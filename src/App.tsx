import { useCallback, useEffect, useState } from 'react';
import { GalleryImage, MenuCategory, MenuItem, SiteSettings } from './types';
import { apiRequest, getAdminToken, setAdminToken } from './lib/api';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { MenuPage } from './pages/MenuPage';
import { AboutPage } from './pages/AboutPage';
import { GalleryPage } from './pages/GalleryPage';
import { ReservationsPage } from './pages/ReservationsPage';
import { ContactPage } from './pages/ContactPage';
import { AdminGate } from './pages/admin/AdminGate';
import { AdminDashboard } from './pages/admin/AdminDashboard';

const FALLBACK_SETTINGS: SiteSettings = {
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

function normalizePath(pathname: string): string {
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean;
}

export default function App() {
  const [path, setPath] = useState<string>(() => normalizePath(window.location.pathname));
  const [settings, setSettings] = useState<SiteSettings>(FALLBACK_SETTINGS);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [gallery, setGallery] = useState<GalleryImage[]>([]);
  const [adminToken, setAdminTokenState] = useState<string | null>(() => getAdminToken());
  const [toast, setToast] = useState<{ msg: string; kind: 'success' | 'error' } | null>(null);

  const handleAdminAuthenticated = useCallback((token: string) => {
    setAdminToken(token);
    setAdminTokenState(token);
  }, []);

  const handleAdminSignOut = useCallback(() => {
    setAdminToken(null);
    setAdminTokenState(null);
  }, []);

  const showToast = useCallback((msg: string, kind: 'success' | 'error' = 'success') => {
    setToast({ msg, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const loadPublicData = useCallback(async () => {
    try {
      const [siteData, menuData, galleryData] = await Promise.all([
        apiRequest<SiteSettings>('/api/public/site'),
        apiRequest<{ categories: MenuCategory[]; items: MenuItem[] }>('/api/public/menu'),
        apiRequest<GalleryImage[]>('/api/public/gallery'),
      ]);
      setSettings(siteData);
      setCategories(menuData.categories);
      setMenuItems(menuData.items);
      setGallery(galleryData);
    } catch (err) {
      console.error('[Public] Failed to load site data:', err);
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  // Sync dynamic SEO title & meta description from Admin settings
  useEffect(() => {
    const baseTitle = settings.seoTitle || `${settings.restaurantName} — Pantelleria, Sicily`;
    document.title = path === '/admin' ? `${settings.restaurantName} Admin` : baseTitle;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta && settings.seoDescription) {
      descMeta.setAttribute('content', settings.seoDescription);
    }
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute('content', baseTitle);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc && settings.seoDescription) {
      ogDesc.setAttribute('content', settings.seoDescription);
    }
  }, [settings.seoTitle, settings.seoDescription, settings.restaurantName, path]);

  useEffect(() => {
    const onPop = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const normalized = normalizePath(nextPath);
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setPath(normalized);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const toastBanner = toast ? (
    <div
      role="status"
      aria-live="polite"
      className={`fixed bottom-5 right-5 z-[60] max-w-sm px-5 py-3.5 text-sm font-medium border shadow-sm transition-opacity ${
        toast.kind === 'error'
          ? 'bg-[#FDF2F2] text-[#991B1B] border-[#F2C6C6]'
          : 'bg-[#181E24] text-white border-[#181E24]'
      }`}
    >
      {toast.msg}
    </div>
  ) : null;

  // Hidden Owner Admin Panel (/admin)
  if (path === '/admin') {
    if (!adminToken) {
      return (
        <>
          <AdminGate
            restaurantName={settings.restaurantName}
            onAuthenticated={handleAdminAuthenticated}
            onBackHome={() => navigate('/')}
          />
          {toastBanner}
        </>
      );
    }
    return (
      <>
        <AdminDashboard
          authToken={adminToken}
          restaurantName={settings.restaurantName}
          onRefreshPublicData={() => void loadPublicData()}
          onSettingsSaved={(updated) => setSettings(updated)}
          onViewSite={() => navigate('/')}
          onSignOut={handleAdminSignOut}
          onTokenRotated={handleAdminAuthenticated}
          onToast={showToast}
        />
        {toastBanner}
      </>
    );
  }

  // Public Restaurant Website
  const renderPage = () => {
    switch (path) {
      case '/menu':
        return (
          <MenuPage
            settings={settings}
            categories={categories}
            items={menuItems}
            onNavigate={navigate}
          />
        );
      case '/about':
        return <AboutPage settings={settings} onNavigate={navigate} />;
      case '/gallery':
        return <GalleryPage settings={settings} images={gallery} />;
      case '/reservations':
        return <ReservationsPage settings={settings} />;
      case '/contact':
        return <ContactPage settings={settings} onNavigate={navigate} />;
      case '/':
      default:
        return (
          <HomePage
            settings={settings}
            categories={categories}
            menuItems={menuItems}
            gallery={gallery}
            onNavigate={navigate}
          />
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F8F6] text-[#181E24]">
      <Header
        restaurantName={settings.restaurantName}
        currentPath={path}
        onNavigate={navigate}
      />
      <main className="flex-1">{renderPage()}</main>
      <Footer settings={settings} onNavigate={navigate} />
      {toastBanner}
    </div>
  );
}
