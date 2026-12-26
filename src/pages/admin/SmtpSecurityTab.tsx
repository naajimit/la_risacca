import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Mail, ShieldCheck } from 'lucide-react';
import { SmtpConfig } from '../../types';
import { apiRequest, setAdminToken } from '../../lib/api';

interface SmtpTabProps {
  authToken: string;
  onUnauthorized: () => void;
  onToast: (msg: string, kind?: 'success' | 'error') => void;
}

interface SecurityTabProps {
  authToken: string;
  onUnauthorized: () => void;
  onTokenRotated: (token: string) => void;
  onToast: (msg: string, kind?: 'success' | 'error') => void;
}

interface TestOutcome {
  ok: boolean;
  message: string;
  code?: string;
  hint?: string;
  messageId?: string;
  response?: string;
  testedAt?: string;
}

export function SmtpTab({ authToken, onUnauthorized, onToast }: SmtpTabProps) {
  const [config, setConfig] = useState<SmtpConfig>({
    enabled: false,
    senderEmail: '',
    hasAppPassword: false,
    appPasswordReadable: false,
    smtpHost: 'smtp.gmail.com',
    smtpPort: 465,
    receiverEmail: '',
    lastTestAt: '',
    lastTestOk: null,
    lastTestMessage: '',
  });
  const [appPassword, setAppPassword] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testOutcome, setTestOutcome] = useState<TestOutcome | null>(null);

  const load = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiRequest<SmtpConfig>('/api/admin/smtp', {
        auth: true,
        token: authToken,
      });
      setConfig(data);
      if (data.lastTestAt && data.lastTestMessage) {
        setTestOutcome({
          ok: Boolean(data.lastTestOk),
          message: data.lastTestMessage,
          testedAt: data.lastTestAt,
        });
      }
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      const message = e.message || 'Failed to load SMTP settings.';
      console.error('[SmtpTab] Failed to load SMTP settings:', err);
      setLoadError(message);
      onToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [authToken, onUnauthorized, onToast]);

  useEffect(() => {
    if (!authToken) return;
    void load();
  }, [authToken, load]);

  const saveSmtp = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const saved = await apiRequest<SmtpConfig>('/api/admin/smtp', {
        method: 'PUT',
        auth: true,
        token: authToken,
        body: JSON.stringify({
          enabled: config.enabled,
          senderEmail: config.senderEmail.trim(),
          appPassword: appPassword.trim() || undefined,
          smtpHost: config.smtpHost.trim() || 'smtp.gmail.com',
          smtpPort: Number(config.smtpPort) || 465,
          receiverEmail: config.receiverEmail.trim(),
        }),
      });
      setConfig(saved);
      setAppPassword('');
      onToast(
        saved.enabled
          ? 'Gmail SMTP configuration saved and notifications are enabled.'
          : 'Gmail SMTP configuration saved (notifications are currently disabled).'
      );
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      console.error('[SmtpTab] Failed to save SMTP settings:', err);
      onToast(e.message || 'Failed to save SMTP settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const sendTest = async () => {
    setTesting(true);
    setTestOutcome(null);
    try {
      const res = await fetch('/api/admin/smtp/test', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        },
        body: JSON.stringify({
          senderEmail: config.senderEmail.trim(),
          appPassword: appPassword.trim() || undefined,
          smtpHost: config.smtpHost.trim() || 'smtp.gmail.com',
          smtpPort: Number(config.smtpPort) || 465,
          receiverEmail: config.receiverEmail.trim(),
        }),
      });
      if (res.status === 401) {
        onUnauthorized();
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        code?: string;
        hint?: string;
        messageId?: string;
        response?: string;
        testedAt?: string;
      };
      if (!res.ok) {
        const msg = data.error || `SMTP test failed (${res.status})`;
        setTestOutcome({
          ok: false,
          message: msg,
          code: data.code,
          hint: data.hint,
          testedAt: data.testedAt,
        });
        onToast(msg, 'error');
        return;
      }
      const msg = data.message || 'Test email sent successfully.';
      setTestOutcome({
        ok: true,
        message: msg,
        messageId: data.messageId,
        response: data.response,
        testedAt: data.testedAt,
      });
      onToast(msg);
    } catch (err) {
      console.error('[SmtpTab] SMTP test failed:', err);
      const msg = err instanceof Error ? err.message : 'SMTP test failed';
      setTestOutcome({ ok: false, message: msg });
      onToast(msg, 'error');
    } finally {
      setTesting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 max-w-3xl animate-pulse">
        <div className="space-y-2">
          <div className="h-8 w-56 bg-[#E5E7EB]" />
          <div className="h-4 w-96 max-w-full bg-[#F0F1EE]" />
        </div>
        <div className="bg-white border border-[#DDE0DA] p-6 sm:p-8 space-y-5">
          <div className="h-7 w-64 bg-[#E5E7EB]" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-10 bg-[#F0F1EE]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-white border border-[#DDE0DA] p-10 text-center space-y-3 max-w-3xl" role="alert">
        <p className="text-sm text-[#991B1B]">{loadError}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="px-4 py-2 text-xs font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">
          Notification Settings
        </h2>
        <p className="text-sm text-[#525B63]">
          Configure Gmail SMTP to receive new table reservation alerts automatically. All SMTP
          credentials are encrypted and stored strictly on the server.
        </p>
      </div>

      {!config.enabled && (
        <div className="bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 text-sm text-[#92400E]">
          Automatic booking email notifications are currently <strong>disabled</strong>. Turn on{' '}
          <strong>Notifications Enabled</strong> below and click <strong>Save Configuration</strong>{' '}
          so new reservations send emails automatically.
        </div>
      )}

      {config.hasAppPassword && config.appPasswordReadable === false && (
        <div className="bg-[#FDF2F2] border border-[#F2C6C6] px-4 py-3 text-sm text-[#991B1B]">
          The previously saved Gmail App Password could not be decrypted by the server. Please
          re-enter your Gmail App Password and click <strong>Save Configuration</strong>.
        </div>
      )}

      <form onSubmit={saveSmtp} className="bg-white border border-[#DDE0DA] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#DDE0DA]">
          <div className="flex items-center gap-3">
            <Mail className="w-5 h-5 text-[#16425B]" strokeWidth={1.75} />
            <div>
              <h3 className="font-editorial text-2xl font-semibold text-[#181E24]">
                Gmail SMTP Configuration
              </h3>
              <p className="text-xs text-[#525B63]">
                App Passwords are never returned to the browser after saving.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 text-sm font-medium cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={config.enabled}
              onChange={(e) => setConfig({ ...config, enabled: e.target.checked })}
              className="w-4 h-4 accent-[#16425B]"
            />
            {config.enabled ? 'Notifications Enabled' : 'Notifications Disabled'}
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Sender Gmail Address</label>
            <input
              type="email"
              value={config.senderEmail}
              onChange={(e) => setConfig({ ...config, senderEmail: e.target.value })}
              placeholder="your-restaurant@gmail.com"
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">
              Gmail App Password{' '}
              {config.hasAppPassword && config.appPasswordReadable !== false && (
                <span className="text-xs font-normal text-[#166534]">
                  (Saved securely — leave blank to keep current password)
                </span>
              )}
            </label>
            <input
              type="password"
              autoComplete="new-password"
              value={appPassword}
              onChange={(e) => setAppPassword(e.target.value)}
              placeholder={
                config.hasAppPassword && config.appPasswordReadable !== false
                  ? '••••••••••••••••'
                  : '16-character Gmail App Password'
              }
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm font-mono"
            />
            <p className="text-xs text-[#525B63] mt-1">
              Requires 2-Step Verification and a 16-character Gmail App Password (spaces are ignored automatically).
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">SMTP Host</label>
            <input
              type="text"
              value={config.smtpHost}
              onChange={(e) => setConfig({ ...config, smtpHost: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">SMTP Port</label>
            <input
              type="number"
              min={1}
              max={65535}
              value={config.smtpPort}
              onChange={(e) =>
                setConfig({ ...config, smtpPort: Number(e.target.value) || 465 })
              }
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm font-mono tabular-nums"
            />
            <p className="text-xs text-[#525B63] mt-1">
              Port 465 uses SSL/TLS · Port 587 uses STARTTLS.
            </p>
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">
              Receiver / Notification Email Address
            </label>
            <input
              type="email"
              value={config.receiverEmail}
              onChange={(e) => setConfig({ ...config, receiverEmail: e.target.value })}
              placeholder="fedevalenza.19@hotmail.it"
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#DDE0DA] flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-[#16425B] text-white text-sm font-medium hover:bg-[#0F2F42] disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Configuration'}
          </button>
          <button
            type="button"
            disabled={testing}
            onClick={sendTest}
            className="px-5 py-2.5 border border-[#DDE0DA] bg-white text-sm font-medium text-[#181E24] hover:border-[#16425B] disabled:opacity-60 cursor-pointer"
          >
            {testing ? 'Testing & Sending...' : 'Send Test Email'}
          </button>
        </div>

        {testOutcome && (
          <div
            role="status"
            className={`border p-4 text-sm space-y-1 ${
              testOutcome.ok
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                : 'bg-[#FDF2F2] border-[#F2C6C6] text-[#991B1B]'
            }`}
          >
            <p className="font-semibold">
              {testOutcome.ok ? 'Test Email Sent Successfully' : 'Test Email Failed'}
              {testOutcome.code ? ` (${testOutcome.code})` : ''}
            </p>
            <p>{testOutcome.message}</p>
            {testOutcome.hint && <p className="text-xs opacity-90">{testOutcome.hint}</p>}
            {testOutcome.response && (
              <p className="text-xs font-mono opacity-85 break-all">Server: {testOutcome.response}</p>
            )}
            {testOutcome.messageId && (
              <p className="text-xs font-mono opacity-85 break-all">
                Message ID: {testOutcome.messageId}
              </p>
            )}
            {testOutcome.testedAt && (
              <p className="text-xs font-mono opacity-75">
                Checked: {new Date(testOutcome.testedAt).toLocaleString()}
              </p>
            )}
          </div>
        )}
      </form>
    </div>
  );
}

export function SecurityTab({
  authToken,
  onUnauthorized,
  onTokenRotated,
  onToast,
}: SecurityTabProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      onToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (newPassword !== confirmPassword) {
      onToast('New password and confirmation do not match.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ ok: boolean; token: string }>(
        '/api/admin/auth/change-password',
        {
          method: 'POST',
          auth: true,
          token: authToken,
          body: JSON.stringify({
            currentPassword,
            newPassword,
            confirmPassword,
          }),
        }
      );
      setAdminToken(res.token);
      onTokenRotated(res.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onToast('Admin Panel password updated successfully.');
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      console.error('[SecurityTab] Failed to update password:', err);
      onToast(e.message || 'Unable to update password', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-xl">
      <div>
        <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">
          Security & Password
        </h2>
        <p className="text-sm text-[#525B63]">
          Update your Owner Admin Panel password. All active sessions will be refreshed on save.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#DDE0DA] p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3 pb-4 border-b border-[#DDE0DA]">
          <ShieldCheck className="w-5 h-5 text-[#16425B]" strokeWidth={1.75} />
          <h3 className="font-editorial text-2xl font-semibold text-[#181E24]">
            Change Admin Panel Password
          </h3>
        </div>

        <div>
          <label htmlFor="sec-current" className="block text-sm font-medium mb-1">
            Current Password
          </label>
          <input
            id="sec-current"
            type="password"
            autoComplete="current-password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
          />
        </div>

        <div>
          <label htmlFor="sec-new" className="block text-sm font-medium mb-1">
            New Password
          </label>
          <input
            id="sec-new"
            type="password"
            autoComplete="new-password"
            required
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
          />
        </div>

        <div>
          <label htmlFor="sec-confirm" className="block text-sm font-medium mb-1">
            Confirm Password
          </label>
          <input
            id="sec-confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-[#16425B] text-white text-sm font-semibold hover:bg-[#0F2F42] disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Updating...' : 'Confirm'}
        </button>
      </form>
    </div>
  );
}
