import { useCallback, useEffect, useState } from 'react';
import {
  CalendarCheck2,
  ExternalLink,
  FolderOpen,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  Settings,
  ShieldCheck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { AdminStats, SiteSettings } from '../../types';
import { apiRequest, setAdminToken } from '../../lib/api';
import { ReservationsTab } from './ReservationsTab';
import { MenuTab } from './MenuTab';
import { GalleryTab } from './GalleryTab';
import { SettingsTab } from './SettingsTab';
import { SecurityTab, SmtpTab } from './SmtpSecurityTab';

type TabKey =
  | 'overview'
  | 'reservations'
  | 'menu'
  | 'categories'
  | 'gallery'
  | 'settings'
  | 'smtp'
  | 'security';

interface AdminDashboardProps {
  authToken: string;
  restaurantName: string;
  onRefreshPublicData: () => void;
  onSettingsSaved: (settings: SiteSettings) => void;
  onViewSite: () => void;
  onSignOut: () => void;
  onTokenRotated: (token: string) => void;
  onToast: (msg: string, kind?: 'success' | 'error') => void;
}

const NAV_ITEMS: Array<{ key: TabKey; label: string; icon: typeof LayoutDashboard }> = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'reservations', label: 'Reservations', icon: CalendarCheck2 },
  { key: 'menu', label: 'Menu Items', icon: UtensilsCrossed },
  { key: 'categories', label: 'Categories', icon: FolderOpen },
  { key: 'gallery', label: 'Gallery', icon: ImageIcon },
  { key: 'settings', label: 'Website & Info', icon: Settings },
  { key: 'smtp', label: 'Notification Settings', icon: Mail },
  { key: 'security', label: 'Security', icon: ShieldCheck },
];

export function AdminDashboard({
  authToken,
  restaurantName,
  onRefreshPublicData,
  onSettingsSaved,
  onViewSite,
  onSignOut,
  onTokenRotated,
  onToast,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<TabKey>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const handleUnauthorized = useCallback(() => {
    setAdminToken(null);
    onSignOut();
  }, [onSignOut]);

  const loadStats = useCallback(async () => {
    if (!authToken) return;
    setStatsLoading(true);
    setStatsError(null);
    try {
      const data = await apiRequest<AdminStats>('/api/admin/stats', {
        auth: true,
        token: authToken,
      });
      setStats(data);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        handleUnauthorized();
        return;
      }
      const message = e.message || 'Unable to load dashboard statistics.';
      console.error('[AdminDashboard] Failed to load stats:', err);
      setStatsError(message);
      onToast(message, 'error');
    } finally {
      setStatsLoading(false);
    }
  }, [authToken, handleUnauthorized, onToast]);

  useEffect(() => {
    if (!authToken) return;
    void loadStats();
  }, [authToken, loadStats]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/admin/auth/logout', {
        method: 'POST',
        auth: true,
        token: authToken,
      });
    } catch (err) {
      console.error('[AdminDashboard] Logout request failed:', err);
    }
    handleUnauthorized();
  };

  const activeLabel = NAV_ITEMS.find((n) => n.key === tab)?.label || 'Overview';

  return (
    <div className="min-h-screen bg-[#F8F8F6] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-[#181E24] text-[#E0E4E7] shrink-0">
        <div className="px-6 py-6 border-b border-white/10">
          <p className="font-editorial text-2xl font-semibold text-white">{restaurantName}</p>
          <p className="text-xs text-[#9AA4AC] mt-0.5">Owner Admin Panel</p>
        </div>

        <nav className="flex-1 py-4 px-3 space-y-0.5" aria-label="Admin sections">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer text-left ${
                  active
                    ? 'bg-[#16425B] text-white'
                    : 'text-[#C7CDD1] hover:bg-white/5 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.75} />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-1">
          <button
            type="button"
            onClick={onViewSite}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#C7CDD1] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            View Live Website
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs text-[#C7CDD1] hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#181E24] text-white px-4 h-14 flex items-center justify-between">
        <span className="font-editorial text-xl font-semibold">{restaurantName} Admin</span>
        <button
          type="button"
          onClick={() => setMobileNavOpen((v) => !v)}
          aria-label="Toggle admin menu"
          className="w-10 h-10 flex items-center justify-center"
        >
          {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {mobileNavOpen && (
        <div className="lg:hidden bg-[#181E24] text-white border-t border-white/10 px-3 py-3 space-y-1">
          {NAV_ITEMS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium ${
                tab === key ? 'bg-[#16425B] text-white' : 'text-[#C7CDD1]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
          <div className="pt-2 border-t border-white/10 flex gap-2">
            <button
              type="button"
              onClick={onViewSite}
              className="flex-1 py-2 text-xs border border-white/20 text-white"
            >
              Live Site
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex-1 py-2 text-xs border border-white/20 text-white"
            >
              Sign Out
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <div className="hidden lg:flex h-14 px-8 bg-white border-b border-[#DDE0DA] items-center justify-between">
          <p className="text-sm text-[#525B63]">
            Admin <span className="mx-2">/</span>
            <span className="text-[#181E24] font-medium">{activeLabel}</span>
          </p>
          <button
            type="button"
            onClick={onViewSite}
            className="text-xs font-medium text-[#16425B] hover:text-[#0F2F42] inline-flex items-center gap-1.5 cursor-pointer"
          >
            View Live Site
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        <main className="flex-1 p-5 sm:p-8 max-w-6xl w-full">
          {tab === 'overview' && (
            <div className="space-y-8">
              <div>
                <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">
                  Dashboard Overview
                </h2>
                <p className="text-sm text-[#525B63]">
                  Live restaurant statistics and recent reservation activity.
                </p>
              </div>

              {statsError && (
                <div
                  role="alert"
                  className="bg-[#FDF2F2] border border-[#F2C6C6] px-4 py-3 text-sm text-[#991B1B] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <span>{statsError}</span>
                  <button
                    type="button"
                    onClick={() => void loadStats()}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-white border border-[#F2C6C6] text-[#991B1B] hover:bg-[#FEE2E2] cursor-pointer self-start sm:self-auto"
                  >
                    Retry
                  </button>
                </div>
              )}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {statsLoading && !stats
                  ? Array.from({ length: 8 }).map((_, idx) => (
                      <div
                        key={idx}
                        className="bg-white border border-[#DDE0DA] p-5 space-y-3 animate-pulse"
                      >
                        <div className="h-3 w-24 bg-[#E5E7EB]" />
                        <div className="h-7 w-14 bg-[#E5E7EB]" />
                      </div>
                    ))
                  : [
                      { label: 'Total Reservations', value: stats?.totalReservations ?? 0 },
                      { label: 'Pending Review', value: stats?.pendingReservations ?? 0 },
                      { label: 'Confirmed Bookings', value: stats?.confirmedReservations ?? 0 },
                      { label: 'Confirmed Guests', value: stats?.totalGuestsConfirmed ?? 0 },
                      { label: 'Menu Items', value: stats?.menuItemsCount ?? 0 },
                      { label: 'Unavailable Dishes', value: stats?.unavailableItemsCount ?? 0 },
                      { label: 'Menu Categories', value: stats?.categoriesCount ?? 0 },
                      { label: 'Gallery Photos', value: stats?.galleryCount ?? 0 },
                    ].map((kpi) => (
                      <div key={kpi.label} className="bg-white border border-[#DDE0DA] p-5">
                        <p className="text-xs text-[#525B63]">{kpi.label}</p>
                        <p className="font-mono text-2xl font-medium text-[#181E24] mt-2 tabular-nums">
                          {kpi.value}
                        </p>
                      </div>
                    ))}
              </div>

              <div className="bg-white border border-[#DDE0DA]">
                <div className="px-5 py-4 border-b border-[#DDE0DA] flex items-center justify-between">
                  <h3 className="font-editorial text-2xl font-semibold text-[#181E24]">
                    Recent Reservations
                  </h3>
                  <button
                    type="button"
                    onClick={() => setTab('reservations')}
                    className="text-xs font-medium text-[#16425B] hover:text-[#0F2F42] cursor-pointer"
                  >
                    Manage all
                  </button>
                </div>
                {statsLoading && !stats ? (
                  <div className="p-6 space-y-3 animate-pulse">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <div key={idx} className="h-9 w-full bg-[#F0F1EE]" />
                    ))}
                  </div>
                ) : statsError && !stats ? (
                  <div className="p-8 text-sm text-[#525B63] flex items-center justify-between gap-4">
                    <span>Could not load recent reservations.</span>
                    <button
                      type="button"
                      onClick={() => void loadStats()}
                      className="text-xs font-medium text-[#16425B] underline underline-offset-4 cursor-pointer"
                    >
                      Try again
                    </button>
                  </div>
                ) : !stats || stats.recentReservations.length === 0 ? (
                  <div className="p-8 text-sm text-[#525B63]">
                    No reservations received yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-[#DDE0DA] bg-[#F8F8F6] text-xs font-medium text-[#525B63]">
                          <th className="py-2.5 px-5">Reference</th>
                          <th className="py-2.5 px-5">Guest</th>
                          <th className="py-2.5 px-5">Date & Time</th>
                          <th className="py-2.5 px-5 text-right">Guests</th>
                          <th className="py-2.5 px-5">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#DDE0DA]">
                        {stats.recentReservations.map((r) => (
                          <tr key={r.id}>
                            <td className="py-3 px-5 font-mono text-xs text-[#16425B] tabular-nums">
                              {r.bookingRef}
                            </td>
                            <td className="py-3 px-5 font-medium text-[#181E24]">{r.name}</td>
                            <td className="py-3 px-5 font-mono text-xs tabular-nums">
                              {r.date} · {r.time}
                            </td>
                            <td className="py-3 px-5 text-right font-mono tabular-nums">
                              {r.guests}
                            </td>
                            <td className="py-3 px-5 text-xs capitalize font-semibold text-[#525B63]">
                              {r.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'reservations' && (
            <ReservationsTab
              authToken={authToken}
              onUnauthorized={handleUnauthorized}
              onToast={onToast}
              onStatsChange={() => void loadStats()}
            />
          )}

          {tab === 'menu' && (
            <MenuTab
              key="menu-items"
              authToken={authToken}
              onUnauthorized={handleUnauthorized}
              mode="items"
              onToast={onToast}
              onDataChange={() => {
                void loadStats();
                onRefreshPublicData();
              }}
            />
          )}

          {tab === 'categories' && (
            <MenuTab
              key="menu-categories"
              authToken={authToken}
              onUnauthorized={handleUnauthorized}
              mode="categories"
              onToast={onToast}
              onDataChange={() => {
                void loadStats();
                onRefreshPublicData();
              }}
            />
          )}

          {tab === 'gallery' && (
            <GalleryTab
              authToken={authToken}
              onUnauthorized={handleUnauthorized}
              onToast={onToast}
              onDataChange={() => {
                void loadStats();
                onRefreshPublicData();
              }}
            />
          )}

          {tab === 'settings' && (
            <SettingsTab
              authToken={authToken}
              onUnauthorized={handleUnauthorized}
              onToast={onToast}
              onSettingsSaved={(updated) => {
                onSettingsSaved(updated);
                onRefreshPublicData();
              }}
            />
          )}

          {tab === 'smtp' && (
            <SmtpTab
              authToken={authToken}
              onUnauthorized={handleUnauthorized}
              onToast={onToast}
            />
          )}

          {tab === 'security' && (
            <SecurityTab
              authToken={authToken}
              onUnauthorized={handleUnauthorized}
              onTokenRotated={onTokenRotated}
              onToast={onToast}
            />
          )}
        </main>
      </div>
    </div>
  );
}
