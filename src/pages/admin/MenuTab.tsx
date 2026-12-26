import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { MenuCategory, MenuItem } from '../../types';
import { apiRequest } from '../../lib/api';
import { ResilientImage } from '../../components/ResilientImage';
import { formatPrice } from '../../lib/safeUrl';

interface MenuTabProps {
  authToken: string;
  onUnauthorized: () => void;
  mode: 'items' | 'categories';
  onToast: (msg: string, kind?: 'success' | 'error') => void;
  onDataChange: () => void;
}

export function MenuTab({
  authToken,
  onUnauthorized,
  mode,
  onToast,
  onDataChange,
}: MenuTabProps) {
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Menu item modal
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemForm, setItemForm] = useState({
    categoryId: '',
    name: '',
    description: '',
    price: '',
    imageUrl: '',
    isAvailable: true,
    isFeatured: false,
    sortOrder: '0',
  });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Category modal
  const [editingCat, setEditingCat] = useState<MenuCategory | null>(null);
  const [catForm, setCatForm] = useState({ name: '', description: '', sortOrder: '0' });
  const [catModalOpen, setCatModalOpen] = useState(false);

  const loadAll = useCallback(async () => {
    if (!authToken) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [cats, menu] = await Promise.all([
        apiRequest<MenuCategory[]>('/api/admin/categories', { auth: true, token: authToken }),
        apiRequest<MenuItem[]>('/api/admin/menu-items', { auth: true, token: authToken }),
      ]);
      setCategories(cats);
      setItems(menu);
    } catch (err) {
      const e = err as Error & { status?: number };
      if (e.status === 401) {
        onUnauthorized();
        return;
      }
      const message = e.message || 'Unable to load menu data.';
      console.error('[MenuTab] Failed to load menu data:', err);
      setLoadError(message);
      onToast(message, 'error');
    } finally {
      setLoading(false);
    }
  }, [authToken, onUnauthorized, onToast]);

  useEffect(() => {
    if (!authToken) return;
    void loadAll();
  }, [authToken, loadAll]);

  const handleMutationError = (err: unknown, fallback: string) => {
    const e = err as Error & { status?: number };
    if (e.status === 401) {
      onUnauthorized();
      return;
    }
    console.error('[MenuTab] Request failed:', err);
    onToast(e.message || fallback, 'error');
  };

  const openNewItem = () => {
    setEditingItem(null);
    setItemForm({
      categoryId: categories[0] ? String(categories[0].id) : '',
      name: '',
      description: '',
      price: '',
      imageUrl: '',
      isAvailable: true,
      isFeatured: false,
      sortOrder: '0',
    });
    setItemModalOpen(true);
  };

  const openEditItem = (item: MenuItem) => {
    setEditingItem(item);
    setItemForm({
      categoryId: String(item.categoryId),
      name: item.name,
      description: item.description,
      price: item.price !== null && item.price !== undefined ? String(item.price) : '',
      imageUrl: item.imageUrl,
      isAvailable: item.isAvailable,
      isFeatured: item.isFeatured,
      sortOrder: String(item.sortOrder),
    });
    setItemModalOpen(true);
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
      setItemForm((prev) => ({ ...prev, imageUrl: res.imageUrl }));
      onToast('Image uploaded.');
    } catch (err) {
      handleMutationError(err, 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const saveItem = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        categoryId: Number(itemForm.categoryId),
        name: itemForm.name.trim(),
        description: itemForm.description.trim(),
        price: itemForm.price.trim() === '' ? null : Number(itemForm.price),
        imageUrl: itemForm.imageUrl.trim(),
        isAvailable: itemForm.isAvailable,
        isFeatured: itemForm.isFeatured,
        sortOrder: Number(itemForm.sortOrder) || 0,
      };
      if (editingItem) {
        await apiRequest(`/api/admin/menu-items/${editingItem.id}`, {
          method: 'PATCH',
          auth: true,
          token: authToken,
          body: JSON.stringify(payload),
        });
        onToast('Menu item updated.');
      } else {
        await apiRequest('/api/admin/menu-items', {
          method: 'POST',
          auth: true,
          token: authToken,
          body: JSON.stringify(payload),
        });
        onToast('Menu item added.');
      }
      setItemModalOpen(false);
      await loadAll();
      onDataChange();
    } catch (err) {
      handleMutationError(err, 'Failed to save item');
    } finally {
      setSaving(false);
    }
  };

  const deleteItem = async (item: MenuItem) => {
    try {
      await apiRequest(`/api/admin/menu-items/${item.id}`, {
        method: 'DELETE',
        auth: true,
        token: authToken,
      });
      onToast(`Removed "${item.name}".`);
      await loadAll();
      onDataChange();
    } catch (err) {
      handleMutationError(err, 'Delete failed');
    }
  };

  const toggleAvailability = async (item: MenuItem) => {
    try {
      await apiRequest(`/api/admin/menu-items/${item.id}`, {
        method: 'PATCH',
        auth: true,
        token: authToken,
        body: JSON.stringify({
          categoryId: item.categoryId,
          name: item.name,
          description: item.description,
          price: item.price,
          imageUrl: item.imageUrl,
          isAvailable: !item.isAvailable,
          isFeatured: item.isFeatured,
          sortOrder: item.sortOrder,
        }),
      });
      await loadAll();
      onDataChange();
    } catch (err) {
      handleMutationError(err, 'Update failed');
    }
  };

  const saveCategory = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: catForm.name.trim(),
        description: catForm.description.trim(),
        sortOrder: Number(catForm.sortOrder) || 0,
      };
      if (editingCat) {
        await apiRequest(`/api/admin/categories/${editingCat.id}`, {
          method: 'PATCH',
          auth: true,
          token: authToken,
          body: JSON.stringify(payload),
        });
        onToast('Category updated.');
      } else {
        await apiRequest('/api/admin/categories', {
          method: 'POST',
          auth: true,
          token: authToken,
          body: JSON.stringify(payload),
        });
        onToast('Category added.');
      }
      setCatModalOpen(false);
      await loadAll();
      onDataChange();
    } catch (err) {
      handleMutationError(err, 'Failed to save category');
    } finally {
      setSaving(false);
    }
  };

  const deleteCategory = async (cat: MenuCategory) => {
    try {
      await apiRequest(`/api/admin/categories/${cat.id}`, {
        method: 'DELETE',
        auth: true,
        token: authToken,
      });
      onToast(`Deleted category "${cat.name}".`);
      await loadAll();
      onDataChange();
    } catch (err) {
      handleMutationError(err, 'Delete failed');
    }
  };

  if (mode === 'categories') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">
              Menu Categories
            </h2>
            <p className="text-sm text-[#525B63]">
              Organize dishes across Pizza, Seafood, Pasta, Desserts, Drinks, and more.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingCat(null);
              setCatForm({ name: '', description: '', sortOrder: String(categories.length + 1) });
              setCatModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#16425B] text-white text-sm font-medium hover:bg-[#0F2F42] cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Add Category
          </button>
        </div>

        <div className="bg-white border border-[#DDE0DA] overflow-x-auto">
          {loading ? (
            <div className="p-6 space-y-3 animate-pulse">
              {Array.from({ length: 4 }).map((_, idx) => (
                <div key={idx} className="h-10 w-full bg-[#F0F1EE]" />
              ))}
            </div>
          ) : loadError ? (
            <div className="p-10 text-center space-y-3" role="alert">
              <p className="text-sm text-[#991B1B]">{loadError}</p>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="px-4 py-2 text-xs font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : categories.length === 0 ? (
            <div className="p-12 text-center">
              <p className="font-editorial text-2xl text-[#181E24]">No categories yet</p>
              <p className="text-sm text-[#525B63] mt-1">
                Click Add Category to organize your menu.
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DDE0DA] bg-[#F8F8F6] text-xs font-medium text-[#525B63]">
                  <th className="py-3 px-4">Order</th>
                  <th className="py-3 px-4">Name</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right">Items</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE0DA]">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#F8F8F6]/70">
                    <td className="py-3 px-4 font-mono text-xs tabular-nums">{cat.sortOrder}</td>
                    <td className="py-3 px-4 font-medium text-[#181E24]">{cat.name}</td>
                    <td className="py-3 px-4 text-[#525B63]">{cat.description || '—'}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {cat.itemCount ?? 0}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCat(cat);
                            setCatForm({
                              name: cat.name,
                              description: cat.description,
                              sortOrder: String(cat.sortOrder),
                            });
                            setCatModalOpen(true);
                          }}
                          aria-label={`Edit ${cat.name}`}
                          className="p-1.5 text-[#525B63] hover:text-[#16425B] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteCategory(cat)}
                          aria-label={`Delete ${cat.name}`}
                          className="p-1.5 text-[#525B63] hover:text-[#991B1B] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {catModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
            onClick={() => setCatModalOpen(false)}
          >
            <form
              onSubmit={saveCategory}
              onClick={(e) => e.stopPropagation()}
              className="bg-white border border-[#DDE0DA] w-full max-w-md p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-editorial text-2xl font-semibold">
                  {editingCat ? 'Edit Category' : 'Add Category'}
                </h3>
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="p-1 text-[#525B63] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Category Name</label>
                <input
                  required
                  value={catForm.name}
                  onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <textarea
                  rows={2}
                  value={catForm.description}
                  onChange={(e) => setCatForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full p-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Sort Order</label>
                <input
                  type="number"
                  min={0}
                  value={catForm.sortOrder}
                  onChange={(e) => setCatForm((p) => ({ ...p, sortOrder: e.target.value }))}
                  className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm font-mono tabular-nums"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCatModalOpen(false)}
                  className="px-4 py-2 text-sm border border-[#DDE0DA] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">Menu Items</h2>
          <p className="text-sm text-[#525B63]">
            Add dishes, update prices (leave blank for seasonal), upload photos, and toggle
            availability.
          </p>
        </div>
        <button
          type="button"
          onClick={openNewItem}
          disabled={categories.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#16425B] text-white text-sm font-medium hover:bg-[#0F2F42] disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Menu Item
        </button>
      </div>

      <div className="bg-white border border-[#DDE0DA] overflow-x-auto">
        {loading ? (
          <div className="p-6 space-y-3 animate-pulse">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div key={idx} className="h-12 w-full bg-[#F0F1EE]" />
            ))}
          </div>
        ) : loadError ? (
          <div className="p-10 text-center space-y-3" role="alert">
            <p className="text-sm text-[#991B1B]">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="px-4 py-2 text-xs font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center">
            <p className="font-editorial text-2xl text-[#181E24]">No menu items yet</p>
            <p className="text-sm text-[#525B63] mt-1">Click Add Menu Item to create your first dish.</p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[#DDE0DA] bg-[#F8F8F6] text-xs font-medium text-[#525B63]">
                <th className="py-3 px-4">Dish</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4">Availability</th>
                <th className="py-3 px-4">Homepage</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DDE0DA]">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-[#F8F8F6]/70">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3 min-w-[220px]">
                      <div className="w-12 h-9 bg-[#F0F1EE] shrink-0 overflow-hidden">
                        <ResilientImage
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-[#181E24] truncate">{item.name}</p>
                        <p className="text-xs text-[#525B63] truncate max-w-xs">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#525B63] whitespace-nowrap">
                    {item.categoryName}
                  </td>
                  <td className="py-3 px-4 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                    {formatPrice(item.price)}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => toggleAvailability(item)}
                      className={`text-xs font-semibold cursor-pointer underline underline-offset-2 ${
                        item.isAvailable ? 'text-[#166534]' : 'text-[#991B1B]'
                      }`}
                    >
                      {item.isAvailable ? 'Available' : 'Unavailable'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#525B63]">
                    {item.isFeatured ? 'Featured' : '—'}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        aria-label={`Edit ${item.name}`}
                        className="p-1.5 text-[#525B63] hover:text-[#16425B] cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item)}
                        aria-label={`Delete ${item.name}`}
                        className="p-1.5 text-[#525B63] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {itemModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setItemModalOpen(false)}
        >
          <form
            onSubmit={saveItem}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#DDE0DA] w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl font-semibold">
                {editingItem ? 'Edit Menu Item' : 'Add Menu Item'}
              </h3>
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="p-1 text-[#525B63] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">Dish Name</label>
                <input
                  required
                  value={itemForm.name}
                  onChange={(e) => setItemForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Category</label>
                <select
                  required
                  value={itemForm.categoryId}
                  onChange={(e) => setItemForm((p) => ({ ...p, categoryId: e.target.value }))}
                  className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">Description</label>
              <textarea
                rows={3}
                value={itemForm.description}
                onChange={(e) => setItemForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full p-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium mb-1">
                  Price (€) <span className="text-xs font-normal text-[#525B63]">(leave blank if seasonal)</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={itemForm.price}
                  onChange={(e) => setItemForm((p) => ({ ...p, price: e.target.value }))}
                  placeholder="e.g. 16.50"
                  className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1">Sort Order</label>
                <input
                  type="number"
                  min="0"
                  value={itemForm.sortOrder}
                  onChange={(e) => setItemForm((p) => ({ ...p, sortOrder: e.target.value }))}
                  className="w-full h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium">Dish Photo</label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={itemForm.imageUrl}
                  onChange={(e) => setItemForm((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="/uploads/... or https://..."
                  className="flex-1 h-10 px-3 bg-[#F8F8F6] border border-[#DDE0DA] text-sm"
                />
                <label className="inline-flex items-center justify-center gap-2 px-4 h-10 border border-[#DDE0DA] bg-white text-sm font-medium text-[#181E24] hover:border-[#16425B] cursor-pointer whitespace-nowrap shrink-0">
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

            <div className="flex flex-wrap items-center gap-6 pt-1 text-sm">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemForm.isAvailable}
                  onChange={(e) => setItemForm((p) => ({ ...p, isAvailable: e.target.checked }))}
                  className="accent-[#16425B]"
                />
                Available
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemForm.isFeatured}
                  onChange={(e) => setItemForm((p) => ({ ...p, isFeatured: e.target.checked }))}
                  className="accent-[#16425B]"
                />
                Featured on Homepage
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#DDE0DA]">
              <button
                type="button"
                onClick={() => setItemModalOpen(false)}
                className="px-4 py-2 text-sm border border-[#DDE0DA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 text-sm font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] disabled:opacity-60 cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
