import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { OpeningHours, SiteSettings } from '../../types';
import { apiRequest } from '../../lib/api';

interface SettingsTabProps {
  authToken: string;
  onUnauthorized: () => void;
  onToast: (msg: string, kind?: 'success' | 'error') => void;
  onSettingsSaved: (updated: SiteSettings) => void;
}

const DAY_KEYS: Array<[keyof OpeningHours, string]> = [
  ['monday', 'Monday'],
  ['tuesday', 'Tuesday'],
  ['wednesday', 'Wednesday'],
  ['thursday', 'Thursday'],
  ['friday', 'Friday'],
  ['saturday', 'Saturday'],
  ['sunday', 'Sunday'],
];

export function SettingsTab({
  authToken,
  onUnauthorized,
  onToast,
  onSettingsSaved,
}: SettingsTabProps) {
  const [form, setForm] = useState<SiteSettings | null>(null);
  const [cuisinesText, setCuisinesText] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'heroImage' | 'aboutImage' | null>(null);

  const load = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiRequest<SiteSettings>('/api/admin/settings', {
        auth: true,
        token: authToken,
      });
      setForm(data);
      setCuisinesText(data.cuisines.join(', '));
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      const message = e.message || 'Unable to load website settings.';
      console.error('[SettingsTab] Failed to load settings:', err);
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

  const handleMutationError = (err: unknown, fallback: string) => {
    const e = err as Error & { status?: number };
    if (e.status === 401) {
      onUnauthorized();
      return;
    }
    console.error('[SettingsTab] Request failed:', err);
    onToast(e.message || fallback, 'error');
  };

  const uploadBanner = async (field: 'heroImage' | 'aboutImage', file: File) => {
    setUploadingField(field);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ imageUrl: string }>('/api/admin/upload', {
        method: 'POST',
        auth: true,
        token: authToken,
        body: fd,
      });
      setForm((prev) => (prev ? { ...prev, [field]: res.imageUrl } : prev));
      onToast('Banner image uploaded.');
    } catch (err) {
      handleMutationError(err, 'Upload failed');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const payload: SiteSettings = {
        ...form,
        cuisines: cuisinesText
          .split(',')
          .map((c) => c.trim())
          .filter(Boolean),
      };
      const saved = await apiRequest<SiteSettings>('/api/admin/settings', {
        method: 'PUT',
        auth: true,
        token: authToken,
        body: JSON.stringify(payload),
      });
      setForm(saved);
      setCuisinesText(saved.cuisines.join(', '));
      onSettingsSaved(saved);
      onToast('Website content and settings saved to live site.');
    } catch (err) {
      handleMutationError(err, 'Failed to save settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="space-y-2">
          <div className="h-8 w-72 bg-[#E5E7EB]" />
          <div className="h-4 w-96 max-w-full bg-[#F0F1EE]" />
        </div>
        <div className="bg-white border border-[#DDE0DA] p-6 space-y-5">
          <div className="h-6 w-56 bg-[#E5E7EB]" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-10 bg-[#F0F1EE]" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !form) {
    return (
      <div className="bg-white border border-[#DDE0DA] p-10 text-center space-y-3" role="alert">
        <p className="text-sm text-[#991B1B]">{loadError || 'Unable to load website settings.'}</p>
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
    <form onSubmit={handleSubmit} className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">
            Website Content & Business Info
          </h2>
          <p className="text-sm text-[#525B63]">
            Changes saved here immediately update the live public website and SEO metadata.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-[#16425B] text-white text-sm font-medium hover:bg-[#0F2F42] disabled:opacity-60 cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {/* Business & Contact */}
      <section className="bg-white border border-[#DDE0DA] p-6 space-y-5">
        <h3 className="font-editorial text-2xl font-semibold text-[#181E24] pb-3 border-b border-[#DDE0DA]">
          Restaurant Information & Contact
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium mb-1">Restaurant Name</label>
            <input
              required
              value={form.restaurantName}
              onChange={(e) => setForm({ ...form, restaurantName: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Average Price</label>
            <input
              value={form.averagePrice}
              onChange={(e) => setForm({ ...form, averagePrice: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Address / Location</label>
            <input
              required
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Phone Number</label>
            <input
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm tabular-nums"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email Address</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">
              Cuisine Types <span className="text-xs font-normal text-[#525B63]">(comma separated)</span>
            </label>
            <input
              value={cuisinesText}
              onChange={(e) => setCuisinesText(e.target.value)}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
        </div>
      </section>

      {/* Links */}
      <section className="bg-white border border-[#DDE0DA] p-6 space-y-5">
        <h3 className="font-editorial text-2xl font-semibold text-[#181E24] pb-3 border-b border-[#DDE0DA]">
          Google Maps & Social Media Links
        </h3>
        <div className="grid grid-cols-1 gap-4">
          <div>
            <label className="block text-sm font-medium mb-1">Google Maps Link</label>
            <input
              type="url"
              value={form.googleMapsUrl}
              onChange={(e) => setForm({ ...form, googleMapsUrl: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Instagram URL</label>
              <input
                type="url"
                value={form.instagramUrl}
                onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Facebook URL</label>
              <input
                type="url"
                value={form.facebookUrl}
                onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Opening Hours */}
      <section className="bg-white border border-[#DDE0DA] p-6 space-y-4">
        <h3 className="font-editorial text-2xl font-semibold text-[#181E24] pb-3 border-b border-[#DDE0DA]">
          Opening Hours
        </h3>
        <p className="text-xs text-[#525B63]">
          Leave blank until confirmed — the public Contact page will advise guests to call.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {DAY_KEYS.map(([key, label]) => (
            <div key={key}>
              <label className="block text-xs font-medium text-[#525B63] mb-1">{label}</label>
              <input
                value={form.openingHours[key]}
                onChange={(e) =>
                  setForm({
                    ...form,
                    openingHours: { ...form.openingHours, [key]: e.target.value },
                  })
                }
                placeholder="e.g. 12:30 – 15:00, 19:00 – 23:00"
                className="w-full h-9 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
              />
            </div>
          ))}
        </div>
        <div>
          <label className="block text-xs font-medium text-[#525B63] mb-1">Hours Note (optional)</label>
          <input
            value={form.openingHoursNote}
            onChange={(e) => setForm({ ...form, openingHoursNote: e.target.value })}
            placeholder="e.g. Seasonal schedule may vary"
            className="w-full h-9 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
          />
        </div>
      </section>

      {/* Homepage & About Content */}
      <section className="bg-white border border-[#DDE0DA] p-6 space-y-5">
        <h3 className="font-editorial text-2xl font-semibold text-[#181E24] pb-3 border-b border-[#DDE0DA]">
          Homepage Banners & Editorial Content
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-medium mb-1">Hero Location Line</label>
            <input
              value={form.heroEyebrow}
              onChange={(e) => setForm({ ...form, heroEyebrow: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Hero Banner Image</label>
            <div className="flex gap-2">
              <input
                value={form.heroImage}
                onChange={(e) => setForm({ ...form, heroImage: e.target.value })}
                className="flex-1 h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
              />
              <label className="inline-flex items-center gap-1.5 px-3 h-10 border border-[#DDE0DA] bg-white text-xs font-medium cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                {uploadingField === 'heroImage' ? '...' : 'Upload'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadBanner('heroImage', f);
                  }}
                />
              </label>
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Hero Headline</label>
            <input
              required
              value={form.heroTitle}
              onChange={(e) => setForm({ ...form, heroTitle: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Hero Subtitle</label>
            <textarea
              rows={2}
              value={form.heroSubtitle}
              onChange={(e) => setForm({ ...form, heroSubtitle: e.target.value })}
              className="w-full p-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Introduction Title</label>
            <input
              value={form.introTitle}
              onChange={(e) => setForm({ ...form, introTitle: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">About Section Image</label>
            <div className="flex gap-2">
              <input
                value={form.aboutImage}
                onChange={(e) => setForm({ ...form, aboutImage: e.target.value })}
                className="flex-1 h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
              />
              <label className="inline-flex items-center gap-1.5 px-3 h-10 border border-[#DDE0DA] bg-white text-xs font-medium cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" />
                {uploadingField === 'aboutImage' ? '...' : 'Upload'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadBanner('aboutImage', f);
                  }}
                />
              </label>
            </div>
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">Introduction Text</label>
            <textarea
              rows={3}
              value={form.introBody}
              onChange={(e) => setForm({ ...form, introBody: e.target.value })}
              className="w-full p-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">About Us Heading</label>
            <input
              value={form.aboutTitle}
              onChange={(e) => setForm({ ...form, aboutTitle: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium mb-1">About Us Description</label>
            <textarea
              rows={4}
              value={form.aboutBody}
              onChange={(e) => setForm({ ...form, aboutBody: e.target.value })}
              className="w-full p-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Reservation Banner Title</label>
            <input
              value={form.reservationBannerTitle}
              onChange={(e) => setForm({ ...form, reservationBannerTitle: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Reservation Banner Subtitle</label>
            <input
              value={form.reservationBannerSubtitle}
              onChange={(e) => setForm({ ...form, reservationBannerSubtitle: e.target.value })}
              className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
            />
          </div>
        </div>
      </section>

      {/* SEO Metadata */}
      <section className="bg-white border border-[#DDE0DA] p-6 space-y-4">
        <h3 className="font-editorial text-2xl font-semibold text-[#181E24] pb-3 border-b border-[#DDE0DA]">
          SEO Title, Description & Metadata
        </h3>
        <div>
          <label className="block text-sm font-medium mb-1">SEO Page Title</label>
          <input
            required
            value={form.seoTitle}
            onChange={(e) => setForm({ ...form, seoTitle: e.target.value })}
            className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Meta Description</label>
          <textarea
            rows={3}
            value={form.seoDescription}
            onChange={(e) => setForm({ ...form, seoDescription: e.target.value })}
            className="w-full p-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
          />
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="px-7 py-3 bg-[#16425B] text-white text-sm font-semibold hover:bg-[#0F2F42] disabled:opacity-60 cursor-pointer"
        >
          {saving ? 'Saving Changes...' : 'Save All Changes'}
        </button>
      </div>
    </form>
  );
}
