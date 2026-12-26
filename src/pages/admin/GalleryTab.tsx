import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { GalleryImage } from '../../types';
import { apiRequest } from '../../lib/api';
import { ResilientImage } from '../../components/ResilientImage';

interface GalleryTabProps {
  authToken: string;
  onUnauthorized: () => void;
  onToast: (msg: string, kind?: 'success' | 'error') => void;
  onDataChange: () => void;
}

export function GalleryTab({
  authToken,
  onUnauthorized,
  onToast,
  onDataChange,
}: GalleryTabProps) {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GalleryImage | null>(null);
  const [form, setForm] = useState({
    title: '',
    caption: '',
    imageUrl: '',
    category: 'Food',
    sortOrder: '0',
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await apiRequest<GalleryImage[]>('/api/admin/gallery', {
        auth: true,
        token: authToken,
      });
      setImages(data);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      const message = e.message || 'Unable to load gallery.';
      console.error('[GalleryTab] Failed to load gallery:', err);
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
    console.error('[GalleryTab] Request failed:', err);
    onToast(e.message || fallback, 'error');
  };

  const handleUpload = async (file: File) => {
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await apiRequest<{ imageUrl: string }>('/api/admin/upload', {
        method: 'POST',
        auth: true,
        token: authToken,
        body: fd,
      });
      setForm((prev) => ({ ...prev, imageUrl: res.imageUrl }));
      onToast('Photo uploaded.');
    } catch (err) {
      handleMutationError(err, 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.imageUrl.trim()) {
      onToast('Please upload an image or enter an image URL.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        caption: form.caption.trim(),
        imageUrl: form.imageUrl.trim(),
        category: form.category.trim() || 'Atmosphere',
        sortOrder: Number(form.sortOrder) || 0,
      };
      if (editing) {
        await apiRequest(`/api/admin/gallery/${editing.id}`, {
          method: 'PATCH',
          auth: true,
          token: authToken,
          body: JSON.stringify(payload),
        });
        onToast('Gallery photo updated.');
      } else {
        await apiRequest('/api/admin/gallery', {
          method: 'POST',
          auth: true,
          token: authToken,
          body: JSON.stringify(payload),
        });
        onToast('Gallery photo added.');
      }
      setModalOpen(false);
      await load();
      onDataChange();
    } catch (err) {
      handleMutationError(err, 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (img: GalleryImage) => {
    try {
      await apiRequest(`/api/admin/gallery/${img.id}`, {
        method: 'DELETE',
        auth: true,
        token: authToken,
      });
      onToast(`Removed "${img.title}".`);
      await load();
      onDataChange();
    } catch (err) {
      handleMutationError(err, 'Delete failed');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">Gallery</h2>
          <p className="text-sm text-[#525B63]">
            Upload, edit, and organize food and restaurant photographs.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setForm({
              title: '',
              caption: '',
              imageUrl: '',
              category: 'Food',
              sortOrder: String(images.length + 1),
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#16425B] text-white text-sm font-medium hover:bg-[#0F2F42] cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Photo
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 animate-pulse">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="bg-white border border-[#DDE0DA] overflow-hidden">
              <div className="aspect-[4/3] bg-[#F0F1EE]" />
              <div className="p-4 space-y-2.5">
                <div className="h-3 w-24 bg-[#E5E7EB]" />
                <div className="h-5 w-40 bg-[#E5E7EB]" />
              </div>
            </div>
          ))}
        </div>
      ) : loadError ? (
        <div className="bg-white border border-[#DDE0DA] p-10 text-center space-y-3" role="alert">
          <p className="text-sm text-[#991B1B]">{loadError}</p>
          <button
            type="button"
            onClick={() => void load()}
            className="px-4 py-2 text-xs font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : images.length === 0 ? (
        <div className="bg-white border border-[#DDE0DA] p-12 text-center">
          <p className="font-editorial text-2xl text-[#181E24]">Gallery is empty</p>
          <p className="text-sm text-[#525B63] mt-1">Upload your first restaurant photo.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {images.map((img) => (
            <div key={img.id} className="bg-white border border-[#DDE0DA] overflow-hidden flex flex-col">
              <div className="aspect-[4/3] bg-[#F0F1EE] overflow-hidden">
                <ResilientImage
                  src={img.imageUrl}
                  alt={img.title}
                  fallbackTitle={img.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-xs text-[#525B63]">
                    {img.category} · Order {img.sortOrder}
                  </p>
                  <h3 className="font-editorial text-xl font-semibold text-[#181E24] mt-0.5">
                    {img.title}
                  </h3>
                  {img.caption && (
                    <p className="text-xs text-[#525B63] mt-1 line-clamp-2">{img.caption}</p>
                  )}
                </div>
                <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#DDE0DA]">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(img);
                      setForm({
                        title: img.title,
                        caption: img.caption,
                        imageUrl: img.imageUrl,
                        category: img.category,
                        sortOrder: String(img.sortOrder),
                      });
                      setModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-[#DDE0DA] hover:border-[#16425B] cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(img)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs border border-[#DDE0DA] text-[#991B1B] hover:bg-[#FDF2F2] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={save}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#DDE0DA] w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl font-semibold">
                {editing ? 'Edit Gallery Photo' : 'Add Gallery Photo'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#525B63] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Title</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Caption</label>
              <input
                value={form.caption}
                onChange={(e) => setForm((p) => ({ ...p, caption: e.target.value }))}
                className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Category</label>
                <input
                  required
                  value={form.category}
                  onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                  placeholder="Food, Atmosphere, Desserts..."
                  className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Sort Order</label>
                <input
                  type="number"
                  min={0}
                  value={form.sortOrder}
                  onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))}
                  className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm font-mono tabular-nums"
                />
              </div>
            </div>
            <div className="space-y-2">
              <label className="block text-sm font-medium">Photo File or URL</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  required
                  value={form.imageUrl}
                  onChange={(e) => setForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="/uploads/... or https://..."
                  className="flex-1 h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
                />
                <label className="inline-flex items-center justify-center gap-2 px-4 h-10 border border-[#DDE0DA] bg-white text-sm font-medium hover:border-[#16425B] cursor-pointer whitespace-nowrap shrink-0">
                  <Upload className="w-4 h-4" />
                  {uploading ? 'Uploading...' : 'Upload'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    disabled={uploading}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUpload(f);
                    }}
                  />
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-[#DDE0DA]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm border border-[#DDE0DA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Photo'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
