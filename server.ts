import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import Database from 'better-sqlite3';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import nodemailer from 'nodemailer';
import multer from 'multer';
import { z } from 'zod';
import net from 'net';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const DATA_DIR = path.resolve(__dirname, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_PATH = path.resolve(DATA_DIR, 'larisacca.sqlite');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Database initialization (SQLite with WAL + Foreign Keys)
// ---------------------------------------------------------------------------
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

try {
  fs.chmodSync(DB_PATH, 0o600);
} catch {
  // Ignore on filesystems that do not support POSIX chmod
}

db.exec(`
  CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    data_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_auth (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_sessions (
    token_hash TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS server_secrets (
    name TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS smtp_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    enabled INTEGER NOT NULL DEFAULT 0,
    sender_email TEXT NOT NULL DEFAULT '',
    app_password_enc TEXT NOT NULL DEFAULT '',
    smtp_host TEXT NOT NULL DEFAULT 'smtp.gmail.com',
    smtp_port INTEGER NOT NULL DEFAULT 465,
    receiver_email TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS menu_categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    price REAL,
    image_url TEXT NOT NULL DEFAULT '',
    is_available INTEGER NOT NULL DEFAULT 1,
    is_featured INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (category_id) REFERENCES menu_categories(id) ON DELETE RESTRICT
  );

  CREATE TABLE IF NOT EXISTS gallery_images (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Atmosphere',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    booking_ref TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    guests INTEGER NOT NULL,
    special_requests TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'rejected')),
    admin_notes TEXT NOT NULL DEFAULT '',
    email_sent INTEGER NOT NULL DEFAULT 0,
    email_error TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

// Safe additive migrations preserving all existing records and configurations
function ensureColumn(table: string, column: string, definition: string) {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!cols.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
ensureColumn('reservations', 'email_error', "TEXT NOT NULL DEFAULT ''");
ensureColumn('smtp_settings', 'last_test_at', "TEXT NOT NULL DEFAULT ''");
ensureColumn('smtp_settings', 'last_test_ok', 'INTEGER');
ensureColumn('smtp_settings', 'last_test_message', "TEXT NOT NULL DEFAULT ''");

// Seed verified La Risacca defaults strictly once (no invented hours, prices, or awards)
const DEFAULT_SETTINGS = {
  restaurantName: 'La Risacca',
  address: 'Via Milano 18, Pantelleria, Sicily, Italy',
  phone: '+39 0923 912 975',
  email: 'fedevalenza.19@hotmail.it',
  instagramUrl: 'https://www.instagram.com/larisacca_pantelleria/',
  facebookUrl: 'https://www.facebook.com/137346679671584/',
  googleMapsUrl: 'https://maps.app.goo.gl/UzTdj1MadwaWw3xZ9',
  cuisines: ['Italian', 'Sicilian', 'Mediterranean', 'Seafood', 'Pizza'],
  averagePrice: '€20–€30 per person',
  heroEyebrow: 'Pantelleria, Sicily',
  heroTitle: 'Coastal Sicilian cooking shaped by sea and stone',
  heroSubtitle:
    'Italian, Sicilian, Mediterranean, seafood, and pizza dishes served at Via Milano 18 on the island of Pantelleria.',
  heroImage: '/src/assets/images/hero_pantelleria_terrace_1797709664753.jpg',
  introTitle: 'A table on Via Milano',
  introBody:
    'Located in the heart of Pantelleria, La Risacca brings together Italian and Sicilian traditions, Mediterranean seafood, and pizza in a relaxed island setting. Average dining spend ranges between €20–€30 per person.',
  aboutTitle: 'Rooted in Pantelleria',
  aboutBody:
    'La Risacca welcomes guests at Via Milano 18 in Pantelleria, Sicily. Our kitchen focuses on Italian, Sicilian, Mediterranean, seafood, and pizza dishes prepared for everyday island lunches and unhurried coastal evenings.',
  aboutImage: '/src/assets/images/gallery_dining_interior_1797709667327.jpg',
  reservationBannerTitle: 'Reserve your table',
  reservationBannerSubtitle:
    'Book online for your visit to La Risacca in Pantelleria. Our team will review and confirm your request directly.',
  openingHours: {
    monday: '',
    tuesday: '',
    wednesday: '',
    thursday: '',
    friday: '',
    saturday: '',
    sunday: '',
  },
  openingHoursNote: '',
  seoTitle: 'La Risacca — Pantelleria, Sicily',
  seoDescription:
    'La Risacca is an Italian, Sicilian, Mediterranean, seafood, and pizza restaurant at Via Milano 18, Pantelleria, Sicily, Italy. Average price €20–€30 per person.',
};

const nowIso = () => new Date().toISOString();

const existingSettings = db.prepare('SELECT id FROM site_settings WHERE id = 1').get();
if (!existingSettings) {
  db.prepare('INSERT INTO site_settings (id, data_json, updated_at) VALUES (1, ?, ?)').run(
    JSON.stringify(DEFAULT_SETTINGS),
    nowIso()
  );
}

const existingSmtp = db.prepare('SELECT id FROM smtp_settings WHERE id = 1').get();
if (!existingSmtp) {
  db.prepare(
    `INSERT INTO smtp_settings (id, enabled, sender_email, app_password_enc, smtp_host, smtp_port, receiver_email, updated_at)
     VALUES (1, 0, '', '', 'smtp.gmail.com', 465, ?, ?)`
  ).run('fedevalenza.19@hotmail.it', nowIso());
}

const catCount = (db.prepare('SELECT COUNT(*) as c FROM menu_categories').get() as { c: number }).c;
if (catCount === 0) {
  const insertCat = db.prepare(
    'INSERT INTO menu_categories (name, description, sort_order) VALUES (?, ?, ?)'
  );
  const categories = [
    ['Pizza', 'Italian pizza prepared in the restaurant kitchen.', 1],
    ['Seafood', 'Mediterranean seafood dishes.', 2],
    ['Pasta', 'Sicilian and Italian pasta courses.', 3],
    ['Italian Dishes', 'Regional Italian and Mediterranean specialties.', 4],
    ['Desserts', 'Traditional Sicilian sweet dishes.', 5],
    ['Drinks', 'Beverages served alongside dinner and lunch.', 6],
  ];
  const tx = db.transaction(() => {
    for (const [name, desc, order] of categories) {
      insertCat.run(name, desc, order);
    }
  });
  tx();
}

const menuCount = (db.prepare('SELECT COUNT(*) as c FROM menu_items').get() as { c: number }).c;
if (menuCount === 0) {
  const findCat = (name: string) =>
    (db.prepare('SELECT id FROM menu_categories WHERE name = ?').get(name) as { id: number } | undefined)?.id;
  const insertItem = db.prepare(
    `INSERT INTO menu_items (category_id, name, description, price, image_url, is_available, is_featured, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const t = nowIso();
  const pizzaId = findCat('Pizza');
  const seafoodId = findCat('Seafood');
  const pastaId = findCat('Pasta');
  const dessertsId = findCat('Desserts');

  // Seed representative visual showcase dishes with NULL price so zero prices are invented.
  // The owner can edit names, descriptions, images, and set real prices in /admin.
  const tx = db.transaction(() => {
    if (seafoodId) {
      insertItem.run(
        seafoodId,
        'Coastal Seafood Selection',
        'Mediterranean seafood plate inspired by the waters surrounding Pantelleria. Update description and price in the Admin Panel.',
        null,
        '/src/assets/images/dish_seafood_platter_1797709665694.jpg',
        1,
        1,
        1,
        t,
        t
      );
    }
    if (pizzaId) {
      insertItem.run(
        pizzaId,
        'Classic Italian Pizza',
        'Traditional tomato, mozzarella, and fresh basil pizza. Update toppings and price in the Admin Panel.',
        null,
        '/src/assets/images/dish_woodfired_pizza_1797709664571.jpg',
        1,
        1,
        1,
        t,
        t
      );
    }
    if (pastaId) {
      insertItem.run(
        pastaId,
        'Sicilian Seafood Pasta',
        'Coastal pasta prepared with shellfish, tomatoes, olive oil, and herbs. Update details and price in the Admin Panel.',
        null,
        '/src/assets/images/dish_sicilian_pasta_1797709666612.jpg',
        1,
        1,
        1,
        t,
        t
      );
    }
    if (dessertsId) {
      insertItem.run(
        dessertsId,
        'Sicilian Dessert',
        'Classic Sicilian sweet course finished with pistachio and citrus notes. Update details and price in the Admin Panel.',
        null,
        '/src/assets/images/dish_italian_dessert_1797709663892.jpg',
        1,
        1,
        1,
        t,
        t
      );
    }
  });
  tx();
}

const galleryCount = (db.prepare('SELECT COUNT(*) as c FROM gallery_images').get() as { c: number }).c;
if (galleryCount === 0) {
  const insertImg = db.prepare(
    `INSERT INTO gallery_images (title, caption, image_url, category, sort_order, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const t = nowIso();
  const seedImages = [
    [
      'Coastal View',
      'Mediterranean horizon inspired by Pantelleria, Sicily.',
      '/src/assets/images/hero_pantelleria_terrace_1797709664753.jpg',
      'Atmosphere',
      1,
    ],
    [
      'Seafood Plate',
      'Mediterranean seafood presentation.',
      '/src/assets/images/dish_seafood_platter_1797709665694.jpg',
      'Food',
      2,
    ],
    [
      'Italian Pizza',
      'Tomato, mozzarella, and basil.',
      '/src/assets/images/dish_woodfired_pizza_1797709664571.jpg',
      'Food',
      3,
    ],
    [
      'Sicilian Pasta',
      'Coastal pasta with shellfish and tomatoes.',
      '/src/assets/images/dish_sicilian_pasta_1797709666612.jpg',
      'Food',
      4,
    ],
    [
      'Sicilian Sweet',
      'Traditional island dessert finish.',
      '/src/assets/images/dish_italian_dessert_1797709663892.jpg',
      'Desserts',
      5,
    ],
    [
      'Dining Room',
      'Calm interior light and Mediterranean stone.',
      '/src/assets/images/gallery_dining_interior_1797709667327.jpg',
      'Atmosphere',
      6,
    ],
  ];
  const tx = db.transaction(() => {
    for (const [title, caption, url, category, sortOrder] of seedImages) {
      insertImg.run(title, caption, url, category, sortOrder, t);
    }
  });
  tx();
}

// ---------------------------------------------------------------------------
// Cryptographic Helpers (password hashing, Bearer tokens, SMTP AES-256-GCM)
// ---------------------------------------------------------------------------
function hashPassword(password: string): { salt: string; hash: string } {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password: string, salt: string, expectedHashHex: string): boolean {
  const actualBuf = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHashHex, 'hex');
  if (actualBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(actualBuf, expectedBuf);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEncryptionKey(): Buffer {
  const envKey = process.env.SMTP_ENCRYPTION_KEY?.trim();
  if (envKey && envKey.length >= 16) {
    return crypto.createHash('sha256').update(envKey).digest();
  }
  const existing = db
    .prepare('SELECT value FROM server_secrets WHERE name = ?')
    .get('smtp_vault_key') as { value: string } | undefined;
  if (existing?.value) {
    return Buffer.from(existing.value, 'hex');
  }
  const generated = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO server_secrets (name, value) VALUES (?, ?)').run(
    'smtp_vault_key',
    generated
  );
  return Buffer.from(generated, 'hex');
}

function encryptSecret(plaintext: string): string {
  if (!plaintext) return '';
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptSecret(payload: string): string {
  if (!payload) return '';
  const parts = payload.split(':');
  if (parts.length !== 3) return '';
  try {
    const [ivHex, tagHex, dataHex] = parts;
    const key = getEncryptionKey();
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, 'hex')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// Validation & Safe Helpers
// ---------------------------------------------------------------------------
function isSafeUrl(url: string, allowEmpty = true): boolean {
  const trimmed = url.trim();
  if (!trimmed) return allowEmpty;
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/uploads/')) {
    return !trimmed.includes('..');
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeSmtpHost(host: string): boolean {
  const h = host.trim().toLowerCase();
  if (!h || h.length > 253) return false;
  if (
    h === 'localhost' ||
    h.endsWith('.localhost') ||
    h.endsWith('.local') ||
    h === 'metadata.google.internal'
  ) {
    return false;
  }
  const ipVersion = net.isIP(h);
  if (ipVersion === 4) {
    const octets = h.split('.').map(Number);
    if (
      octets[0] === 0 ||
      octets[0] === 10 ||
      octets[0] === 127 ||
      (octets[0] === 169 && octets[1] === 254) ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168)
    ) {
      return false;
    }
  } else if (ipVersion === 6) {
    if (h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) {
      return false;
    }
  }
  return /^[a-z0-9.-]+$/.test(h);
}

function escapeHtml(str: string): string {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function neutralizeCsvCell(val: unknown): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = "'" + s;
  }
  return `"${s.replaceAll('"', '""')}"`;
}

function getSiteSettings() {
  const row = db.prepare('SELECT data_json FROM site_settings WHERE id = 1').get() as
    | { data_json: string }
    | undefined;
  if (!row) return DEFAULT_SETTINGS;
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(row.data_json) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function generateBookingRef(): string {
  const datePart = new Date().toISOString().slice(2, 10).replaceAll('-', '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `LR-${datePart}-${rand}`;
}

// ---------------------------------------------------------------------------
// Auth & Rate Limiting Middleware
// ---------------------------------------------------------------------------
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const MAX_LOGIN_ATTEMPTS = 12;

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string') return fwd.split(',')[0].trim();
  return req.socket.remoteAddress || 'unknown';
}

function checkLoginRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return true;
  }
  if (entry.count >= MAX_LOGIN_ATTEMPTS) return false;
  entry.count += 1;
  return true;
}

function hasAdminCredentialConfigured(): {
  hasDbHash: boolean;
  hasEnvPassword: boolean;
} {
  const row = db.prepare('SELECT id FROM admin_auth WHERE id = 1').get();
  const envPass = process.env.ADMIN_INITIAL_PASSWORD || '';
  return {
    hasDbHash: Boolean(row),
    hasEnvPassword: envPass.length > 0,
  };
}

function verifyAdminPassword(candidate: string): boolean {
  const row = db
    .prepare('SELECT password_salt, password_hash FROM admin_auth WHERE id = 1')
    .get() as { password_salt: string; password_hash: string } | undefined;
  if (row) {
    return verifyPassword(candidate, row.password_salt, row.password_hash);
  }
  const envPass = process.env.ADMIN_INITIAL_PASSWORD || '';
  if (envPass.length > 0) {
    return timingSafeStringEqual(candidate, envPass);
  }
  return false;
}

function createSession(): string {
  // Prune expired sessions opportunistically
  db.prepare('DELETE FROM admin_sessions WHERE expires_at < ?').run(Date.now());
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
  db.prepare(
    'INSERT INTO admin_sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)'
  ).run(tokenHash, nowIso(), expiresAt);
  return rawToken;
}

function extractBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7).trim();
  return token.length >= 32 ? token : null;
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const tokenHash = hashToken(token);
  const session = db
    .prepare('SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = ?')
    .get(tokenHash) as { token_hash: string; expires_at: number } | undefined;
  if (!session || session.expires_at < Date.now()) {
    if (session) {
      db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(tokenHash);
    }
    res.status(401).json({ error: 'Session expired. Please sign in again.' });
    return;
  }
  next();
}

// ---------------------------------------------------------------------------
// Nodemailer Gmail SMTP Notification Service
// ---------------------------------------------------------------------------
interface SmtpRow {
  enabled: number;
  sender_email: string;
  app_password_enc: string;
  smtp_host: string;
  smtp_port: number;
  receiver_email: string;
  updated_at: string;
  last_test_at?: string;
  last_test_ok?: number | null;
  last_test_message?: string;
}

function getSmtpConfig(): SmtpRow {
  return (
    (db.prepare('SELECT * FROM smtp_settings WHERE id = 1').get() as SmtpRow | undefined) || {
      enabled: 0,
      sender_email: '',
      app_password_enc: '',
      smtp_host: 'smtp.gmail.com',
      smtp_port: 465,
      receiver_email: '',
      updated_at: nowIso(),
      last_test_at: '',
      last_test_ok: null,
      last_test_message: '',
    }
  );
}

function formatSmtpError(err: unknown): { message: string; code: string; hint: string } {
  const e = err as { code?: string; responseCode?: number; response?: string; message?: string };
  const code = e?.code || (e?.responseCode ? `SMTP_${e.responseCode}` : 'SMTP_ERROR');
  const raw = e?.message || 'SMTP delivery failed';

  if (code === 'EAUTH' || e?.responseCode === 535 || raw.includes('535-5.7.8') || raw.includes('BadCredentials')) {
    return {
      code,
      message: `Gmail authentication failed (${raw}).`,
      hint: 'Verify that 2-Step Verification is enabled on the sender Gmail account and use a valid 16-character Gmail App Password (not your regular Gmail password).',
    };
  }
  if (e?.responseCode === 534 || raw.includes('534-')) {
    return {
      code,
      message: `Gmail rejected sign-in (${raw}).`,
      hint: 'Generate a Gmail App Password at Google Account → Security → App passwords.',
    };
  }
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return {
      code,
      message: `Could not resolve SMTP host (${raw}).`,
      hint: 'Confirm SMTP Host is set to smtp.gmail.com.',
    };
  }
  if (code === 'ECONNREFUSED' || code === 'ETIMEDOUT' || code === 'ESOCKET' || raw.toLowerCase().includes('timeout')) {
    return {
      code,
      message: `Could not connect to SMTP server (${raw}).`,
      hint: 'Use smtp.gmail.com with Port 465 (SSL) or try Port 587 (STARTTLS).',
    };
  }
  if (code === 'EENVELOPE') {
    return {
      code,
      message: `SMTP server rejected sender or recipient address (${raw}).`,
      hint: 'Check that both Sender Gmail Address and Receiver Email Address are valid.',
    };
  }
  return { code, message: raw, hint: '' };
}

interface MailResult {
  ok: boolean;
  error?: string;
  code?: string;
  hint?: string;
  messageId?: string;
  response?: string;
}

async function sendMailWithConfig(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
  verifyFirst?: boolean;
  overrideConfig?: {
    senderEmail: string;
    appPassword: string;
    smtpHost: string;
    smtpPort: number;
  };
}): Promise<MailResult> {
  const row = getSmtpConfig();
  const senderEmail = (params.overrideConfig?.senderEmail ?? row.sender_email).trim();
  const rawStoredPass = row.app_password_enc;
  const appPassword = (
    params.overrideConfig?.appPassword !== undefined
      ? params.overrideConfig.appPassword
      : decryptSecret(rawStoredPass)
  ).replace(/\s+/g, '');
  const smtpHost = (params.overrideConfig?.smtpHost ?? (row.smtp_host || 'smtp.gmail.com')).trim();
  const smtpPort = Number(params.overrideConfig?.smtpPort ?? (row.smtp_port || 465));

  if (!senderEmail) {
    return {
      ok: false,
      code: 'MISSING_SENDER',
      error: 'Sender Gmail Address is not configured.',
      hint: 'Enter your Gmail address in Notification Settings and save.',
    };
  }
  if (!appPassword) {
    if (params.overrideConfig?.appPassword === undefined && rawStoredPass) {
      return {
        ok: false,
        code: 'DECRYPT_FAILED',
        error: 'Stored Gmail App Password could not be decrypted.',
        hint: 'Re-enter your Gmail App Password in Notification Settings and click Save Configuration.',
      };
    }
    return {
      ok: false,
      code: 'MISSING_PASSWORD',
      error: 'Gmail App Password is not configured.',
      hint: 'Enter your 16-character Gmail App Password in Notification Settings and save.',
    };
  }
  if (!params.to || !params.to.trim()) {
    return {
      ok: false,
      code: 'MISSING_RECEIVER',
      error: 'Receiver Notification Email Address is not configured.',
      hint: 'Enter the email address that should receive bookings and save.',
    };
  }
  if (!isSafeSmtpHost(smtpHost)) {
    return {
      ok: false,
      code: 'INVALID_HOST',
      error: 'SMTP host is not permitted.',
      hint: 'Use smtp.gmail.com.',
    };
  }

  try {
    const isImplicitSsl = smtpPort === 465;
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: isImplicitSsl,
      requireTLS: smtpPort === 587,
      auth: {
        user: senderEmail,
        pass: appPassword,
      },
      tls: {
        servername: smtpHost,
        minVersion: 'TLSv1.2',
      },
      connectionTimeout: 12000,
      greetingTimeout: 12000,
      socketTimeout: 15000,
    });

    if (params.verifyFirst) {
      await transporter.verify();
    }

    const info = await transporter.sendMail({
      from: `"La Risacca" <${senderEmail}>`,
      replyTo: senderEmail,
      to: params.to.trim(),
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    return {
      ok: true,
      messageId: info.messageId || '',
      response: info.response || 'Accepted by SMTP server',
    };
  } catch (err) {
    const formatted = formatSmtpError(err);
    return {
      ok: false,
      error: formatted.message,
      code: formatted.code,
      hint: formatted.hint,
    };
  }
}

async function notifyOwnerOfBooking(reservation: {
  booking_ref: string;
  name: string;
  phone: string;
  email: string;
  date: string;
  time: string;
  guests: number;
  special_requests: string;
}): Promise<MailResult> {
  const smtp = getSmtpConfig();
  if (!smtp.enabled) {
    const msg = 'Notifications are disabled in Admin Panel → Notification Settings.';
    console.warn(`[SMTP] Booking ${reservation.booking_ref} skipped: ${msg}`);
    return { ok: false, code: 'DISABLED', error: msg };
  }
  if (!smtp.receiver_email || !smtp.sender_email || !smtp.app_password_enc) {
    const msg = 'SMTP configuration is incomplete (missing sender, app password, or receiver email).';
    console.warn(`[SMTP] Booking ${reservation.booking_ref} skipped: ${msg}`);
    return { ok: false, code: 'INCOMPLETE', error: msg };
  }

  const subject = `New Table Reservation ${reservation.booking_ref} — ${reservation.name}`;
  const text = [
    `New Table Reservation at La Risacca`,
    `Reference: ${reservation.booking_ref}`,
    `Name: ${reservation.name}`,
    `Phone: ${reservation.phone}`,
    reservation.email ? `Email: ${reservation.email}` : null,
    `Date: ${reservation.date}`,
    `Time: ${reservation.time}`,
    `Guests: ${reservation.guests}`,
    `Special Requests: ${reservation.special_requests || 'None'}`,
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; color: #181E24; max-width: 560px; margin: 0 auto; border: 1px solid #DDE0DA; padding: 28px; background: #FFFFFF;">
      <h2 style="margin: 0 0 6px; color: #16425B; font-size: 22px;">New Reservation Request</h2>
      <p style="margin: 0 0 20px; color: #525B63; font-size: 13px;">Reference: <strong>${escapeHtml(reservation.booking_ref)}</strong></p>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr><td style="padding: 8px 0; color: #525B63; border-bottom: 1px solid #F0F1EE;">Guest Name</td><td style="padding: 8px 0; text-align: right; font-weight: 600; border-bottom: 1px solid #F0F1EE;">${escapeHtml(reservation.name)}</td></tr>
        <tr><td style="padding: 8px 0; color: #525B63; border-bottom: 1px solid #F0F1EE;">Phone</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #F0F1EE;">${escapeHtml(reservation.phone)}</td></tr>
        ${reservation.email ? `<tr><td style="padding: 8px 0; color: #525B63; border-bottom: 1px solid #F0F1EE;">Email</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #F0F1EE;">${escapeHtml(reservation.email)}</td></tr>` : ''}
        <tr><td style="padding: 8px 0; color: #525B63; border-bottom: 1px solid #F0F1EE;">Date</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #F0F1EE;">${escapeHtml(reservation.date)}</td></tr>
        <tr><td style="padding: 8px 0; color: #525B63; border-bottom: 1px solid #F0F1EE;">Time</td><td style="padding: 8px 0; text-align: right; border-bottom: 1px solid #F0F1EE;">${escapeHtml(reservation.time)}</td></tr>
        <tr><td style="padding: 8px 0; color: #525B63; border-bottom: 1px solid #F0F1EE;">Guests</td><td style="padding: 8px 0; text-align: right; font-weight: 600; border-bottom: 1px solid #F0F1EE;">${escapeHtml(String(reservation.guests))}</td></tr>
        <tr><td style="padding: 10px 0; color: #525B63; vertical-align: top;">Special Requests</td><td style="padding: 10px 0; text-align: right;">${escapeHtml(reservation.special_requests || 'None')}</td></tr>
      </table>
      <p style="margin: 22px 0 0; font-size: 12px; color: #525B63;">Open the Owner Admin Panel to confirm or reject this reservation.</p>
    </div>
  `;

  const result = await sendMailWithConfig({
    to: smtp.receiver_email,
    subject,
    text,
    html,
  });
  if (result.ok) {
    console.log(
      `[SMTP] Booking ${reservation.booking_ref} notification sent to ${smtp.receiver_email} (messageId=${result.messageId || 'n/a'})`
    );
  } else {
    console.error(
      `[SMTP] Booking ${reservation.booking_ref} notification failed [${result.code || 'ERR'}]: ${result.error}`
    );
  }
  return result;
}

async function notifyGuestStatusChange(reservation: {
  booking_ref: string;
  name: string;
  email: string;
  date: string;
  time: string;
  guests: number;
  status: 'confirmed' | 'rejected';
  admin_notes: string;
}): Promise<boolean> {
  const smtp = getSmtpConfig();
  if (!smtp.enabled || !reservation.email || !smtp.sender_email || !smtp.app_password_enc) {
    return false;
  }
  const settings = getSiteSettings();
  const isConfirmed = reservation.status === 'confirmed';
  const subject = isConfirmed
    ? `Reservation Confirmed — La Risacca (${reservation.booking_ref})`
    : `Reservation Update — La Risacca (${reservation.booking_ref})`;
  const text = isConfirmed
    ? `Hello ${reservation.name},\n\nYour table reservation at La Risacca (${reservation.booking_ref}) is confirmed for ${reservation.date} at ${reservation.time} (${reservation.guests} guests).\n\nAddress: ${settings.address}\nPhone: ${settings.phone}\n${reservation.admin_notes ? `\nNote from restaurant: ${reservation.admin_notes}\n` : ''}\nWe look forward to welcoming you.`
    : `Hello ${reservation.name},\n\nThank you for contacting La Risacca. Unfortunately, we are unable to accommodate your reservation request (${reservation.booking_ref}) for ${reservation.date} at ${reservation.time}.\n${reservation.admin_notes ? `\nNote from restaurant: ${reservation.admin_notes}\n` : ''}\nPlease call us at ${settings.phone} if you would like to arrange another time.`;
  const html = `
    <div style="font-family: 'Helvetica Neue', Arial, sans-serif; color: #181E24; max-width: 560px; margin: 0 auto; border: 1px solid #DDE0DA; padding: 28px; background: #FFFFFF;">
      <h2 style="margin: 0 0 8px; color: #16425B;">${isConfirmed ? 'Your table is confirmed' : 'Update on your reservation request'}</h2>
      <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6;">Hello ${escapeHtml(reservation.name)},</p>
      <p style="margin: 0 0 18px; font-size: 14px; line-height: 1.6;">${
        isConfirmed
          ? `We are pleased to confirm your reservation at La Risacca for <strong>${escapeHtml(reservation.date)}</strong> at <strong>${escapeHtml(reservation.time)}</strong> for <strong>${escapeHtml(String(reservation.guests))} guests</strong>.`
          : `Unfortunately, we cannot accommodate your reservation request for <strong>${escapeHtml(reservation.date)}</strong> at <strong>${escapeHtml(reservation.time)}</strong>.`
      }</p>
      <p style="margin: 0 0 12px; font-size: 13px; color: #525B63;">Reference: <strong>${escapeHtml(reservation.booking_ref)}</strong></p>
      ${reservation.admin_notes ? `<p style="margin: 14px 0; padding: 12px; background: #F8F8F6; font-size: 13px;"><strong>Message from La Risacca:</strong> ${escapeHtml(reservation.admin_notes)}</p>` : ''}
      <p style="margin: 18px 0 0; font-size: 12px; color: #525B63;">${escapeHtml(settings.address)} · ${escapeHtml(settings.phone)}</p>
    </div>
  `;
  const result = await sendMailWithConfig({
    to: reservation.email,
    subject,
    text,
    html,
  });
  return result.ok;
}

// ---------------------------------------------------------------------------
// File Uploads (strict MIME + extension + magic bytes + 5MB limit)
// ---------------------------------------------------------------------------
const ALLOWED_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
    filename: (_req, file, cb) => {
      const ext = ALLOWED_EXT[file.mimetype];
      if (!ext) {
        cb(new Error('Unsupported image format'), '');
        return;
      }
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_EXT[file.mimetype]) {
      cb(null, true);
    } else {
      cb(new Error('Only JPEG, PNG, and WebP images are permitted.'));
    }
  },
});

function verifyImageMagicBytes(filePath: string, mime: string): boolean {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);
    if (mime === 'image/jpeg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mime === 'image/png') {
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mime === 'image/webp') {
      return (
        buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP'
      );
    }
    return false;
  } catch {
    return false;
  }
}

function safeUnlinkUpload(imageUrl: string) {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const filename = path.basename(imageUrl);
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return;
  try {
    if (fs.existsSync(resolved)) fs.unlinkSync(resolved);
  } catch {
    // Ignore unlink errors
  }
}

// ---------------------------------------------------------------------------
// Zod Schemas
// ---------------------------------------------------------------------------
const reservationSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name').max(120),
  phone: z
    .string()
    .trim()
    .min(6, 'Please enter a valid phone number')
    .max(40)
    .regex(/^[+0-9()\s-]+$/, 'Phone number contains invalid characters'),
  email: z.string().trim().email('Please enter a valid email address').max(160).optional().or(z.literal('')),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please select a valid date'),
  time: z.string().regex(/^\d{2}:\d{2}$/, 'Please select a valid time'),
  guests: z.coerce.number().int().min(1, 'Minimum 1 guest').max(30, 'For parties over 30, please call us'),
  specialRequests: z.string().trim().max(800).optional().default(''),
});

const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(300).optional().default(''),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

const menuItemSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(600).optional().default(''),
  price: z.union([z.number().min(0).max(9999), z.null(), z.literal('')]).optional(),
  imageUrl: z.string().trim().max(500).optional().default(''),
  isAvailable: z.boolean().optional().default(true),
  isFeatured: z.boolean().optional().default(false),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

const gallerySchema = z.object({
  title: z.string().trim().min(1).max(120),
  caption: z.string().trim().max(400).optional().default(''),
  imageUrl: z.string().trim().min(1).max(500),
  category: z.string().trim().min(1).max(60).optional().default('Atmosphere'),
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

const settingsSchema = z.object({
  restaurantName: z.string().trim().min(1).max(100),
  address: z.string().trim().min(1).max(240),
  phone: z.string().trim().min(1).max(50),
  email: z.string().trim().email().max(160),
  instagramUrl: z.string().trim().max(400),
  facebookUrl: z.string().trim().max(400),
  googleMapsUrl: z.string().trim().max(400),
  cuisines: z.array(z.string().trim().min(1).max(50)).max(20),
  averagePrice: z.string().trim().max(100),
  heroEyebrow: z.string().trim().max(100),
  heroTitle: z.string().trim().min(1).max(180),
  heroSubtitle: z.string().trim().max(400),
  heroImage: z.string().trim().max(500),
  introTitle: z.string().trim().max(140),
  introBody: z.string().trim().max(1200),
  aboutTitle: z.string().trim().max(140),
  aboutBody: z.string().trim().max(2400),
  aboutImage: z.string().trim().max(500),
  reservationBannerTitle: z.string().trim().max(140),
  reservationBannerSubtitle: z.string().trim().max(400),
  openingHours: z.object({
    monday: z.string().trim().max(80),
    tuesday: z.string().trim().max(80),
    wednesday: z.string().trim().max(80),
    thursday: z.string().trim().max(80),
    friday: z.string().trim().max(80),
    saturday: z.string().trim().max(80),
    sunday: z.string().trim().max(80),
  }),
  openingHoursNote: z.string().trim().max(300),
  seoTitle: z.string().trim().min(1).max(120),
  seoDescription: z.string().trim().max(320),
});

// ---------------------------------------------------------------------------
// Express Application
// ---------------------------------------------------------------------------
const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(express.json({ limit: '1mb' }));

// Uploaded images served safely
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    dotfiles: 'deny',
    maxAge: '7d',
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  })
);

// ---------------------------------------------------------------------------
// Public API Routes
// ---------------------------------------------------------------------------
app.get('/api/public/site', (_req, res) => {
  res.json(getSiteSettings());
});

app.get('/api/public/menu', (_req, res) => {
  const categories = db
    .prepare('SELECT id, name, description, sort_order as sortOrder FROM menu_categories ORDER BY sort_order ASC, name ASC')
    .all();
  const items = db
    .prepare(
      `SELECT id, category_id as categoryId, name, description, price, image_url as imageUrl,
              is_available as isAvailable, is_featured as isFeatured, sort_order as sortOrder
       FROM menu_items
       ORDER BY sort_order ASC, name ASC`
    )
    .all()
    .map((row) => {
      const r = row as Record<string, unknown>;
      return {
        ...r,
        isAvailable: Boolean(r.isAvailable),
        isFeatured: Boolean(r.isFeatured),
      };
    });
  res.json({ categories, items });
});

app.get('/api/public/gallery', (_req, res) => {
  const images = db
    .prepare(
      `SELECT id, title, caption, image_url as imageUrl, category, sort_order as sortOrder
       FROM gallery_images
       ORDER BY sort_order ASC, id DESC`
    )
    .all();
  res.json(images);
});

app.post('/api/reservations', async (req, res) => {
  const parsed = reservationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid reservation details' });
    return;
  }

  const data = parsed.data;
  const todayStr = new Date().toISOString().slice(0, 10);
  if (data.date < todayStr) {
    res.status(400).json({ error: 'Please select today or a future date.' });
    return;
  }

  const bookingRef = generateBookingRef();
  const t = nowIso();

  try {
    const info = db
      .prepare(
        `INSERT INTO reservations (booking_ref, name, phone, email, date, time, guests, special_requests, status, admin_notes, email_sent, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', '', 0, ?, ?)`
      )
      .run(
        bookingRef,
        data.name,
        data.phone,
        data.email || '',
        data.date,
        data.time,
        data.guests,
        data.specialRequests || '',
        t,
        t
      );

    // Send owner email notification immediately if Gmail SMTP is enabled, and persist outcome
    let notificationSent = false;
    try {
      const mailResult = await notifyOwnerOfBooking({
        booking_ref: bookingRef,
        name: data.name,
        phone: data.phone,
        email: data.email || '',
        date: data.date,
        time: data.time,
        guests: data.guests,
        special_requests: data.specialRequests || '',
      });
      notificationSent = mailResult.ok;
      if (mailResult.ok) {
        db.prepare('UPDATE reservations SET email_sent = 1, email_error = ? WHERE id = ?').run(
          '',
          info.lastInsertRowid
        );
      } else {
        db.prepare('UPDATE reservations SET email_sent = 0, email_error = ? WHERE id = ?').run(
          mailResult.error || 'Email delivery failed',
          info.lastInsertRowid
        );
      }
    } catch (mailErr) {
      const msg = mailErr instanceof Error ? mailErr.message : 'Unexpected email error';
      console.error(`[SMTP] Booking ${bookingRef} exception:`, msg);
      db.prepare('UPDATE reservations SET email_sent = 0, email_error = ? WHERE id = ?').run(
        msg,
        info.lastInsertRowid
      );
      notificationSent = false;
    }

    res.status(201).json({
      bookingRef,
      name: data.name,
      date: data.date,
      time: data.time,
      guests: data.guests,
      status: 'pending',
      notificationSent,
    });
  } catch {
    res.status(500).json({ error: 'Unable to save reservation right now. Please call us directly.' });
  }
});

// ---------------------------------------------------------------------------
// Admin Authentication Routes
// ---------------------------------------------------------------------------
app.get('/api/admin/auth/status', (_req, res) => {
  const { hasDbHash, hasEnvPassword } = hasAdminCredentialConfigured();
  res.json({
    needsSetup: !hasDbHash && !hasEnvPassword,
  });
});

app.post('/api/admin/auth/setup', (req, res) => {
  const { hasDbHash, hasEnvPassword } = hasAdminCredentialConfigured();
  if (hasDbHash || hasEnvPassword) {
    res.status(403).json({ error: 'Admin password is already configured.' });
    return;
  }
  const schema = z.object({
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    confirmPassword: z.string(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password' });
    return;
  }
  if (parsed.data.password !== parsed.data.confirmPassword) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }
  const { salt, hash } = hashPassword(parsed.data.password);
  // Atomic insert guarded by CHECK (id = 1)
  try {
    db.prepare(
      'INSERT INTO admin_auth (id, password_salt, password_hash, updated_at) VALUES (1, ?, ?, ?)'
    ).run(salt, hash, nowIso());
  } catch {
    res.status(403).json({ error: 'Admin password is already configured.' });
    return;
  }
  const token = createSession();
  res.status(201).json({ token });
});

app.post('/api/admin/auth/login', (req, res) => {
  const ip = getClientIp(req);
  if (!checkLoginRateLimit(ip)) {
    res.status(429).json({ error: 'Too many login attempts. Please wait 15 minutes and try again.' });
    return;
  }
  const { hasDbHash, hasEnvPassword } = hasAdminCredentialConfigured();
  if (!hasDbHash && !hasEnvPassword) {
    res.status(409).json({ error: 'Admin password has not been set up yet.' });
    return;
  }
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password || !verifyAdminPassword(password)) {
    res.status(401).json({ error: 'Incorrect password.' });
    return;
  }
  loginAttempts.delete(ip);
  const token = createSession();
  res.json({ token });
});

app.get('/api/admin/auth/me', requireAdmin, (_req, res) => {
  res.json({ authenticated: true, role: 'owner' });
});

app.post('/api/admin/auth/logout', requireAdmin, (req, res) => {
  const token = extractBearerToken(req);
  if (token) {
    db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').run(hashToken(token));
  }
  res.json({ ok: true });
});

app.post('/api/admin/auth/change-password', requireAdmin, (req, res) => {
  const schema = z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters').max(128),
    confirmPassword: z.string().min(1, 'Please confirm the new password'),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
    return;
  }
  if (parsed.data.newPassword !== parsed.data.confirmPassword) {
    res.status(400).json({ error: 'New password and confirmation do not match.' });
    return;
  }
  if (!verifyAdminPassword(parsed.data.currentPassword)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }

  const { salt, hash } = hashPassword(parsed.data.newPassword);
  db.prepare(
    `INSERT INTO admin_auth (id, password_salt, password_hash, updated_at)
     VALUES (1, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET password_salt = excluded.password_salt, password_hash = excluded.password_hash, updated_at = excluded.updated_at`
  ).run(salt, hash, nowIso());

  // Rotate sessions — revoke all other sessions and issue fresh token for current owner
  db.prepare('DELETE FROM admin_sessions').run();
  const newToken = createSession();
  res.json({ ok: true, token: newToken });
});

// ---------------------------------------------------------------------------
// Protected Admin Routes
// ---------------------------------------------------------------------------
app.get('/api/admin/stats', requireAdmin, (_req, res) => {
  try {
    const totalReservations = (
      db.prepare('SELECT COUNT(*) as c FROM reservations').get() as { c: number }
    ).c;
    const pendingReservations = (
      db.prepare("SELECT COUNT(*) as c FROM reservations WHERE status = 'pending'").get() as { c: number }
    ).c;
    const confirmedReservations = (
      db.prepare("SELECT COUNT(*) as c FROM reservations WHERE status = 'confirmed'").get() as { c: number }
    ).c;
    const totalGuestsConfirmed = (
      db.prepare("SELECT COALESCE(SUM(guests), 0) as s FROM reservations WHERE status = 'confirmed'").get() as {
        s: number;
      }
    ).s;
    const menuItemsCount = (db.prepare('SELECT COUNT(*) as c FROM menu_items').get() as { c: number }).c;
    const unavailableItemsCount = (
      db.prepare('SELECT COUNT(*) as c FROM menu_items WHERE is_available = 0').get() as { c: number }
    ).c;
    const categoriesCount = (
      db.prepare('SELECT COUNT(*) as c FROM menu_categories').get() as { c: number }
    ).c;
    const galleryCountVal = (
      db.prepare('SELECT COUNT(*) as c FROM gallery_images').get() as { c: number }
    ).c;
    const recentReservations = db
      .prepare(
        `SELECT id, booking_ref as bookingRef, name, phone, email, date, time, guests,
                special_requests as specialRequests, status, admin_notes as adminNotes,
                email_sent as emailSent, created_at as createdAt
         FROM reservations
         ORDER BY created_at DESC
         LIMIT 6`
      )
      .all()
      .map((r) => ({ ...(r as object), emailSent: Boolean((r as { emailSent: number }).emailSent) }));

    res.json({
      totalReservations,
      pendingReservations,
      confirmedReservations,
      totalGuestsConfirmed,
      menuItemsCount,
      unavailableItemsCount,
      categoriesCount,
      galleryCount: galleryCountVal,
      recentReservations,
    });
  } catch (err) {
    console.error('[admin/stats] Failed to load dashboard stats:', err);
    res.status(500).json({ error: 'Unable to load dashboard statistics.' });
  }
});

app.get('/api/admin/reservations', requireAdmin, (req, res) => {
  const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  let sql = `SELECT id, booking_ref as bookingRef, name, phone, email, date, time, guests,
                    special_requests as specialRequests, status, admin_notes as adminNotes,
                    email_sent as emailSent, email_error as emailError,
                    created_at as createdAt, updated_at as updatedAt
             FROM reservations WHERE 1=1`;
  const params: unknown[] = [];

  if (statusFilter === 'pending' || statusFilter === 'confirmed' || statusFilter === 'rejected') {
    sql += ' AND status = ?';
    params.push(statusFilter);
  }
  if (search) {
    sql += ' AND (LOWER(name) LIKE ? OR LOWER(phone) LIKE ? OR LOWER(booking_ref) LIKE ? OR LOWER(email) LIKE ?)';
    const like = `%${search}%`;
    params.push(like, like, like, like);
  }
  sql += ' ORDER BY date DESC, time DESC, created_at DESC';

  const rows = db
    .prepare(sql)
    .all(...params)
    .map((r) => ({ ...(r as object), emailSent: Boolean((r as { emailSent: number }).emailSent) }));
  res.json(rows);
});

app.patch('/api/admin/reservations/:id', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid reservation ID' });
    return;
  }
  const schema = z.object({
    status: z.enum(['pending', 'confirmed', 'rejected']).optional(),
    adminNotes: z.string().trim().max(800).optional(),
    notifyGuest: z.boolean().optional().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid update' });
    return;
  }

  const existing = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id) as
    | {
        id: number;
        booking_ref: string;
        name: string;
        email: string;
        date: string;
        time: string;
        guests: number;
        status: string;
        admin_notes: string;
      }
    | undefined;

  if (!existing) {
    res.status(404).json({ error: 'Reservation not found' });
    return;
  }

  const nextStatus = parsed.data.status ?? existing.status;
  const nextNotes = parsed.data.adminNotes ?? existing.admin_notes;

  db.prepare(
    'UPDATE reservations SET status = ?, admin_notes = ?, updated_at = ? WHERE id = ?'
  ).run(nextStatus, nextNotes, nowIso(), id);

  let guestNotified = false;
  if (
    parsed.data.notifyGuest &&
    (nextStatus === 'confirmed' || nextStatus === 'rejected') &&
    existing.email
  ) {
    guestNotified = await notifyGuestStatusChange({
      booking_ref: existing.booking_ref,
      name: existing.name,
      email: existing.email,
      date: existing.date,
      time: existing.time,
      guests: existing.guests,
      status: nextStatus,
      admin_notes: nextNotes,
    });
  }

  const updated = db
    .prepare(
      `SELECT id, booking_ref as bookingRef, name, phone, email, date, time, guests,
              special_requests as specialRequests, status, admin_notes as adminNotes,
              email_sent as emailSent, email_error as emailError,
              created_at as createdAt, updated_at as updatedAt
       FROM reservations WHERE id = ?`
    )
    .get(id) as Record<string, unknown>;

  res.json({
    ...updated,
    emailSent: Boolean(updated.emailSent),
    guestNotified,
  });
});

app.post('/api/admin/reservations/:id/resend-email', requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid reservation ID' });
    return;
  }
  const existing = db.prepare('SELECT * FROM reservations WHERE id = ?').get(id) as
    | {
        id: number;
        booking_ref: string;
        name: string;
        phone: string;
        email: string;
        date: string;
        time: string;
        guests: number;
        special_requests: string;
      }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Reservation not found' });
    return;
  }
  const result = await notifyOwnerOfBooking(existing);
  if (result.ok) {
    db.prepare('UPDATE reservations SET email_sent = 1, email_error = ?, updated_at = ? WHERE id = ?').run(
      '',
      nowIso(),
      id
    );
    res.json({
      ok: true,
      message: `Notification email sent (${result.response || 'accepted'}).`,
      messageId: result.messageId || '',
    });
    return;
  }
  db.prepare('UPDATE reservations SET email_sent = 0, email_error = ?, updated_at = ? WHERE id = ?').run(
    result.error || 'Email delivery failed',
    nowIso(),
    id
  );
  res.status(400).json({
    error: result.error || 'Failed to send reservation notification.',
    code: result.code || 'SMTP_ERROR',
    hint: result.hint || '',
  });
});

app.delete('/api/admin/reservations/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid reservation ID' });
    return;
  }
  const info = db.prepare('DELETE FROM reservations WHERE id = ?').run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Reservation not found' });
    return;
  }
  res.json({ ok: true });
});

app.get('/api/admin/reservations/export', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT booking_ref, name, phone, email, date, time, guests, status, special_requests, admin_notes, created_at
       FROM reservations ORDER BY date DESC, time DESC`
    )
    .all() as Array<Record<string, unknown>>;

  const headers = [
    'Reference',
    'Name',
    'Phone',
    'Email',
    'Date',
    'Time',
    'Guests',
    'Status',
    'Special Requests',
    'Owner Notes',
    'Created At',
  ];
  const lines = [headers.map(neutralizeCsvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.booking_ref,
        r.name,
        r.phone,
        r.email,
        r.date,
        r.time,
        r.guests,
        r.status,
        r.special_requests,
        r.admin_notes,
        r.created_at,
      ]
        .map(neutralizeCsvCell)
        .join(',')
    );
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="la-risacca-reservations.csv"');
  res.send(lines.join('\r\n'));
});

// Categories CRUD
app.get('/api/admin/categories', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT c.id, c.name, c.description, c.sort_order as sortOrder,
              COUNT(m.id) as itemCount
       FROM menu_categories c
       LEFT JOIN menu_items m ON m.category_id = c.id
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`
    )
    .all();
  res.json(rows);
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const parsed = categorySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid category' });
    return;
  }
  try {
    const info = db
      .prepare('INSERT INTO menu_categories (name, description, sort_order) VALUES (?, ?, ?)')
      .run(parsed.data.name, parsed.data.description, parsed.data.sortOrder);
    res.status(201).json({
      id: Number(info.lastInsertRowid),
      ...parsed.data,
      itemCount: 0,
    });
  } catch {
    res.status(409).json({ error: 'A category with that name already exists.' });
  }
});

app.patch('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const parsed = categorySchema.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: 'Invalid category data' });
    return;
  }
  try {
    const info = db
      .prepare('UPDATE menu_categories SET name = ?, description = ?, sort_order = ? WHERE id = ?')
      .run(parsed.data.name, parsed.data.description, parsed.data.sortOrder, id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Category not found' });
      return;
    }
    res.json({ id, ...parsed.data });
  } catch {
    res.status(409).json({ error: 'A category with that name already exists.' });
  }
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid category ID' });
    return;
  }
  const linked = (
    db.prepare('SELECT COUNT(*) as c FROM menu_items WHERE category_id = ?').get(id) as { c: number }
  ).c;
  if (linked > 0) {
    res.status(409).json({
      error: `Move or delete the ${linked} menu item(s) in this category first.`,
    });
    return;
  }
  const info = db.prepare('DELETE FROM menu_categories WHERE id = ?').run(id);
  if (info.changes === 0) {
    res.status(404).json({ error: 'Category not found' });
    return;
  }
  res.json({ ok: true });
});

// Menu Items CRUD
app.get('/api/admin/menu-items', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT m.id, m.category_id as categoryId, c.name as categoryName, m.name, m.description,
              m.price, m.image_url as imageUrl, m.is_available as isAvailable,
              m.is_featured as isFeatured, m.sort_order as sortOrder,
              m.created_at as createdAt, m.updated_at as updatedAt
       FROM menu_items m
       LEFT JOIN menu_categories c ON c.id = m.category_id
       ORDER BY c.sort_order ASC, m.sort_order ASC, m.name ASC`
    )
    .all()
    .map((row) => {
      const r = row as Record<string, unknown>;
      return {
        ...r,
        isAvailable: Boolean(r.isAvailable),
        isFeatured: Boolean(r.isFeatured),
      };
    });
  res.json(rows);
});

app.post('/api/admin/menu-items', requireAdmin, (req, res) => {
  const parsed = menuItemSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid menu item' });
    return;
  }
  if (!isSafeUrl(parsed.data.imageUrl, true)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  const cat = db.prepare('SELECT id FROM menu_categories WHERE id = ?').get(parsed.data.categoryId);
  if (!cat) {
    res.status(400).json({ error: 'Selected category does not exist.' });
    return;
  }
  const priceVal =
    parsed.data.price === '' || parsed.data.price === undefined || parsed.data.price === null
      ? null
      : Number(parsed.data.price);
  const t = nowIso();
  const info = db
    .prepare(
      `INSERT INTO menu_items (category_id, name, description, price, image_url, is_available, is_featured, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.categoryId,
      parsed.data.name,
      parsed.data.description,
      priceVal,
      parsed.data.imageUrl,
      parsed.data.isAvailable ? 1 : 0,
      parsed.data.isFeatured ? 1 : 0,
      parsed.data.sortOrder,
      t,
      t
    );
  res.status(201).json({ id: Number(info.lastInsertRowid), ...parsed.data, price: priceVal });
});

app.patch('/api/admin/menu-items/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const parsed = menuItemSchema.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: 'Invalid menu item data' });
    return;
  }
  if (!isSafeUrl(parsed.data.imageUrl, true)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  const existing = db.prepare('SELECT image_url FROM menu_items WHERE id = ?').get(id) as
    | { image_url: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Menu item not found' });
    return;
  }
  const priceVal =
    parsed.data.price === '' || parsed.data.price === undefined || parsed.data.price === null
      ? null
      : Number(parsed.data.price);
  db.prepare(
    `UPDATE menu_items
     SET category_id = ?, name = ?, description = ?, price = ?, image_url = ?,
         is_available = ?, is_featured = ?, sort_order = ?, updated_at = ?
     WHERE id = ?`
  ).run(
    parsed.data.categoryId,
    parsed.data.name,
    parsed.data.description,
    priceVal,
    parsed.data.imageUrl,
    parsed.data.isAvailable ? 1 : 0,
    parsed.data.isFeatured ? 1 : 0,
    parsed.data.sortOrder,
    nowIso(),
    id
  );
  if (existing.image_url !== parsed.data.imageUrl && existing.image_url.startsWith('/uploads/')) {
    // Only delete upload if nothing else references it
    const refs = (
      db.prepare('SELECT COUNT(*) as c FROM menu_items WHERE image_url = ?').get(existing.image_url) as {
        c: number;
      }
    ).c;
    const gRefs = (
      db.prepare('SELECT COUNT(*) as c FROM gallery_images WHERE image_url = ?').get(existing.image_url) as {
        c: number;
      }
    ).c;
    if (refs === 0 && gRefs === 0) safeUnlinkUpload(existing.image_url);
  }
  res.json({ id, ...parsed.data, price: priceVal });
});

app.delete('/api/admin/menu-items/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid menu item ID' });
    return;
  }
  const existing = db.prepare('SELECT image_url FROM menu_items WHERE id = ?').get(id) as
    | { image_url: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Menu item not found' });
    return;
  }
  db.prepare('DELETE FROM menu_items WHERE id = ?').run(id);
  if (existing.image_url.startsWith('/uploads/')) {
    const refs = (
      db.prepare('SELECT COUNT(*) as c FROM menu_items WHERE image_url = ?').get(existing.image_url) as {
        c: number;
      }
    ).c;
    const gRefs = (
      db.prepare('SELECT COUNT(*) as c FROM gallery_images WHERE image_url = ?').get(existing.image_url) as {
        c: number;
      }
    ).c;
    if (refs === 0 && gRefs === 0) safeUnlinkUpload(existing.image_url);
  }
  res.json({ ok: true });
});

// Gallery CRUD
app.get('/api/admin/gallery', requireAdmin, (_req, res) => {
  const rows = db
    .prepare(
      `SELECT id, title, caption, image_url as imageUrl, category, sort_order as sortOrder, created_at as createdAt
       FROM gallery_images
       ORDER BY sort_order ASC, id DESC`
    )
    .all();
  res.json(rows);
});

app.post('/api/admin/gallery', requireAdmin, (req, res) => {
  const parsed = gallerySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid gallery image' });
    return;
  }
  if (!isSafeUrl(parsed.data.imageUrl, false)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  const info = db
    .prepare(
      `INSERT INTO gallery_images (title, caption, image_url, category, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      parsed.data.title,
      parsed.data.caption,
      parsed.data.imageUrl,
      parsed.data.category,
      parsed.data.sortOrder,
      nowIso()
    );
  res.status(201).json({ id: Number(info.lastInsertRowid), ...parsed.data });
});

app.patch('/api/admin/gallery/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const parsed = gallerySchema.safeParse(req.body);
  if (!Number.isInteger(id) || id <= 0 || !parsed.success) {
    res.status(400).json({ error: 'Invalid gallery image data' });
    return;
  }
  if (!isSafeUrl(parsed.data.imageUrl, false)) {
    res.status(400).json({ error: 'Invalid image URL' });
    return;
  }
  const info = db
    .prepare(
      `UPDATE gallery_images SET title = ?, caption = ?, image_url = ?, category = ?, sort_order = ?
       WHERE id = ?`
    )
    .run(
      parsed.data.title,
      parsed.data.caption,
      parsed.data.imageUrl,
      parsed.data.category,
      parsed.data.sortOrder,
      id
    );
  if (info.changes === 0) {
    res.status(404).json({ error: 'Image not found' });
    return;
  }
  res.json({ id, ...parsed.data });
});

app.delete('/api/admin/gallery/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid image ID' });
    return;
  }
  const existing = db.prepare('SELECT image_url FROM gallery_images WHERE id = ?').get(id) as
    | { image_url: string }
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Image not found' });
    return;
  }
  db.prepare('DELETE FROM gallery_images WHERE id = ?').run(id);
  if (existing.image_url.startsWith('/uploads/')) {
    const refs = (
      db.prepare('SELECT COUNT(*) as c FROM gallery_images WHERE image_url = ?').get(existing.image_url) as {
        c: number;
      }
    ).c;
    const mRefs = (
      db.prepare('SELECT COUNT(*) as c FROM menu_items WHERE image_url = ?').get(existing.image_url) as {
        c: number;
      }
    ).c;
    if (refs === 0 && mRefs === 0) safeUnlinkUpload(existing.image_url);
  }
  res.json({ ok: true });
});

// Safe image upload endpoint
app.post('/api/admin/upload', requireAdmin, (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message || 'Upload failed' });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'No image file provided' });
      return;
    }
    if (!verifyImageMagicBytes(req.file.path, req.file.mimetype)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {
        // Ignore
      }
      res.status(400).json({ error: 'Uploaded file is not a valid image.' });
      return;
    }
    res.status(201).json({ imageUrl: `/uploads/${req.file.filename}` });
  });
});

// Site settings
app.get('/api/admin/settings', requireAdmin, (_req, res) => {
  res.json(getSiteSettings());
});

app.put('/api/admin/settings', requireAdmin, (req, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings' });
    return;
  }
  const s = parsed.data;
  if (
    !isSafeUrl(s.instagramUrl, true) ||
    !isSafeUrl(s.facebookUrl, true) ||
    !isSafeUrl(s.googleMapsUrl, true) ||
    !isSafeUrl(s.heroImage, true) ||
    !isSafeUrl(s.aboutImage, true)
  ) {
    res.status(400).json({ error: 'One or more URLs are invalid. Use http:// or https:// links.' });
    return;
  }
  db.prepare(
    `INSERT INTO site_settings (id, data_json, updated_at) VALUES (1, ?, ?)
     ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at`
  ).run(JSON.stringify(s), nowIso());
  res.json(s);
});

// Gmail SMTP Configuration (App Password strictly server-side, never returned)
app.get('/api/admin/smtp', requireAdmin, (_req, res) => {
  const row = getSmtpConfig();
  const hasAppPassword = Boolean(row.app_password_enc);
  const appPasswordReadable = hasAppPassword ? Boolean(decryptSecret(row.app_password_enc)) : false;
  res.json({
    enabled: Boolean(row.enabled),
    senderEmail: row.sender_email,
    hasAppPassword,
    appPasswordReadable,
    smtpHost: row.smtp_host || 'smtp.gmail.com',
    smtpPort: row.smtp_port || 465,
    receiverEmail: row.receiver_email,
    updatedAt: row.updated_at,
    lastTestAt: row.last_test_at || '',
    lastTestOk: row.last_test_ok === null || row.last_test_ok === undefined ? null : Boolean(row.last_test_ok),
    lastTestMessage: row.last_test_message || '',
  });
});

app.put('/api/admin/smtp', requireAdmin, (req, res) => {
  const schema = z.object({
    enabled: z.boolean(),
    senderEmail: z.string().trim().email('Valid Gmail sender address required').or(z.literal('')),
    appPassword: z.string().max(200).optional(),
    smtpHost: z.string().trim().min(1).max(253).default('smtp.gmail.com'),
    smtpPort: z.coerce.number().int().min(1).max(65535).default(465),
    receiverEmail: z.string().trim().email('Valid receiver email required').or(z.literal('')),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid SMTP configuration' });
    return;
  }
  if (!isSafeSmtpHost(parsed.data.smtpHost)) {
    res.status(400).json({ error: 'Invalid or disallowed SMTP host.' });
    return;
  }
  const existing = getSmtpConfig();
  const cleanedPass = parsed.data.appPassword ? parsed.data.appPassword.replace(/\s+/g, '') : '';
  const nextEncPassword =
    cleanedPass.length > 0 ? encryptSecret(cleanedPass) : existing.app_password_enc;

  if (parsed.data.enabled && (!parsed.data.senderEmail || !nextEncPassword || !parsed.data.receiverEmail)) {
    res.status(400).json({
      error: 'Sender Gmail address, App Password, and Receiver Email are required to enable notifications.',
    });
    return;
  }

  const savedAt = nowIso();
  db.prepare(
    `UPDATE smtp_settings
     SET enabled = ?, sender_email = ?, app_password_enc = ?, smtp_host = ?, smtp_port = ?, receiver_email = ?, updated_at = ?
     WHERE id = 1`
  ).run(
    parsed.data.enabled ? 1 : 0,
    parsed.data.senderEmail,
    nextEncPassword,
    parsed.data.smtpHost,
    parsed.data.smtpPort,
    parsed.data.receiverEmail,
    savedAt
  );

  const hasAppPassword = Boolean(nextEncPassword);
  res.json({
    enabled: parsed.data.enabled,
    senderEmail: parsed.data.senderEmail,
    hasAppPassword,
    appPasswordReadable: hasAppPassword ? Boolean(decryptSecret(nextEncPassword)) : false,
    smtpHost: parsed.data.smtpHost,
    smtpPort: parsed.data.smtpPort,
    receiverEmail: parsed.data.receiverEmail,
    updatedAt: savedAt,
    lastTestAt: existing.last_test_at || '',
    lastTestOk:
      existing.last_test_ok === null || existing.last_test_ok === undefined
        ? null
        : Boolean(existing.last_test_ok),
    lastTestMessage: existing.last_test_message || '',
  });
});

app.post('/api/admin/smtp/test', requireAdmin, async (req, res) => {
  const schema = z.object({
    senderEmail: z.string().trim().email('Valid sender Gmail address required').or(z.literal('')).optional(),
    appPassword: z.string().max(200).optional(),
    smtpHost: z.string().trim().max(253).optional(),
    smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
    receiverEmail: z.string().trim().email('Valid receiver email required').or(z.literal('')).optional(),
  });
  const parsed = schema.safeParse(req.body || {});
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid test parameters' });
    return;
  }
  const existing = getSmtpConfig();
  const to = (parsed.data.receiverEmail || existing.receiver_email || '').trim();
  if (!to) {
    res.status(400).json({
      error: 'Please enter a Receiver Notification Email Address first.',
      code: 'MISSING_RECEIVER',
    });
    return;
  }

  const enteredSender = (parsed.data.senderEmail || '').trim();
  const enteredPass = (parsed.data.appPassword || '').replace(/\s+/g, '');
  const enteredHost = (parsed.data.smtpHost || '').trim();
  const enteredPort = parsed.data.smtpPort;

  const hasOverride =
    enteredSender.length > 0 ||
    enteredPass.length > 0 ||
    enteredHost.length > 0 ||
    enteredPort !== undefined;

  const overrideConfig = hasOverride
    ? {
        senderEmail: enteredSender || existing.sender_email,
        appPassword: enteredPass || decryptSecret(existing.app_password_enc),
        smtpHost: enteredHost || existing.smtp_host || 'smtp.gmail.com',
        smtpPort: enteredPort ?? (existing.smtp_port || 465),
      }
    : undefined;

  const testedSource = enteredPass || (enteredSender && enteredSender !== existing.sender_email)
    ? 'form'
    : 'saved';
  const testedAt = nowIso();
  const effectiveHost = overrideConfig?.smtpHost || existing.smtp_host || 'smtp.gmail.com';
  const effectivePort = overrideConfig?.smtpPort || existing.smtp_port || 465;

  console.log(`[SMTP] Running test email via ${effectiveHost}:${effectivePort} to ${to} (${testedSource})`);

  const result = await sendMailWithConfig({
    to,
    subject: 'La Risacca — Gmail SMTP Test Notification',
    text: `Your Gmail SMTP configuration (${effectiveHost}:${effectivePort}) is connected and working for La Risacca table reservation notifications.\nTested at: ${testedAt}`,
    html: `<div style="font-family: Arial, sans-serif; color: #181E24; max-width: 520px; border: 1px solid #DDE0DA; padding: 24px;">
      <h2 style="margin: 0 0 10px; color: #16425B;">SMTP Connection Confirmed</h2>
      <p style="margin: 0 0 10px; font-size: 14px; line-height: 1.6;">Your Gmail SMTP notification settings for <strong>La Risacca</strong> are working. New website table reservations will be delivered to this email address.</p>
      <p style="margin: 0; font-size: 12px; color: #525B63;">Server: ${escapeHtml(effectiveHost)}:${escapeHtml(String(effectivePort))} · ${escapeHtml(testedAt)}</p>
    </div>`,
    verifyFirst: true,
    overrideConfig,
  });

  if (!result.ok) {
    const recordMsg = result.hint ? `${result.error} ${result.hint}` : (result.error || 'SMTP test failed.');
    db.prepare(
      'UPDATE smtp_settings SET last_test_at = ?, last_test_ok = 0, last_test_message = ? WHERE id = 1'
    ).run(testedAt, recordMsg);
    console.error(`[SMTP] Test failed [${result.code || 'ERR'}]: ${result.error}`);
    res.status(400).json({
      ok: false,
      error: result.error || 'SMTP test failed.',
      code: result.code || 'SMTP_ERROR',
      hint: result.hint || '',
      testedAt,
      testedSource,
    });
    return;
  }

  const okMsg = `Test email accepted by ${effectiveHost}:${effectivePort} and sent to ${to}.`;
  db.prepare(
    'UPDATE smtp_settings SET last_test_at = ?, last_test_ok = 1, last_test_message = ? WHERE id = 1'
  ).run(testedAt, okMsg);
  console.log(`[SMTP] Test email sent to ${to} (messageId=${result.messageId || 'n/a'})`);

  res.json({
    ok: true,
    message: okMsg,
    messageId: result.messageId || '',
    response: result.response || '',
    testedAt,
    testedSource,
  });
});

// Unknown API routes return JSON 404
app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// ---------------------------------------------------------------------------
// Frontend Serving with Dynamic SEO Metadata Injection
// ---------------------------------------------------------------------------
function injectSeoMetadata(html: string): string {
  const s = getSiteSettings();
  const title = escapeHtml(s.seoTitle || `${s.restaurantName} — Pantelleria, Sicily`);
  const desc = escapeHtml(s.seoDescription || '');
  return html
    .replace(/<title>.*?<\/title>/is, `<title>${title}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="description" content="${desc}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:title" content="${title}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:description" content="${desc}" />`
    );
}

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        const templatePath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(templatePath, 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        template = injectSeoMetadata(template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.use('*', (_req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      const html = fs.readFileSync(indexPath, 'utf-8');
      res.status(200).set({ 'Content-Type': 'text/html' }).end(injectSeoMetadata(html));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`La Risacca server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
