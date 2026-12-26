import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { MenuCategory, MenuItem, SiteSettings } from '../types';
import { ResilientImage } from '../components/ResilientImage';
import { formatPrice } from '../lib/safeUrl';

interface MenuPageProps {
  settings: SiteSettings;
  categories: MenuCategory[];
  items: MenuItem[];
  onNavigate: (path: string) => void;
}

export function MenuPage({ settings, categories, items, onNavigate }: MenuPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<number | 'all'>('all');
  const [search, setSearch] = useState('');

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories
      .filter((c) => selectedCategory === 'all' || c.id === selectedCategory)
      .map((cat) => {
        const catItems = items.filter((item) => {
          if (item.categoryId !== cat.id) return false;
          if (!q) return true;
          return (
            item.name.toLowerCase().includes(q) ||
            item.description.toLowerCase().includes(q) ||
            cat.name.toLowerCase().includes(q)
          );
        });
        return { category: cat, items: catItems };
      })
      .filter((group) => group.items.length > 0 || (selectedCategory === group.category.id && !q));
  }, [categories, items, selectedCategory, search]);

  return (
    <div className="bg-[#F8F8F6] min-h-[70vh]">
      {/* Page Header */}
      <section className="bg-white border-b border-[#DDE0DA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <p className="text-xs font-medium text-[#525B63] mb-2">
            {settings.restaurantName} · {settings.averagePrice}
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#181E24] leading-tight">
            Digital Menu
          </h1>
          <p className="text-base text-[#525B63] max-w-2xl mt-3 leading-relaxed">
            Explore our offerings across {categories.map((c) => c.name).join(', ')}. Availability and
            seasonal pricing are updated directly by our kitchen.
          </p>

          {/* Interactive Filter Controls */}
          <div className="mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div
              role="tablist"
              aria-label="Menu categories"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedCategory === 'all'}
                onClick={() => setSelectedCategory('all')}
                className={`px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-[#16425B] text-white'
                    : 'bg-[#F0F1EE] text-[#181E24] hover:bg-[#E3E6E0]'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedCategory === cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat.id
                      ? 'bg-[#16425B] text-white'
                      : 'bg-[#F0F1EE] text-[#181E24] hover:bg-[#E3E6E0]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-[#525B63] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search dishes..."
                aria-label="Search menu dishes"
                className="w-full h-10 pl-9 pr-3 text-sm bg-[#F8F8F6] border border-[#DDE0DA] text-[#181E24] placeholder:text-[#7A838A] focus:outline-none focus:border-[#16425B]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Menu Listings */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16 space-y-16">
        {filteredCategories.length === 0 ? (
          <div className="py-16 text-center bg-white border border-[#DDE0DA] px-6">
            <p className="font-editorial text-2xl text-[#181E24]">No matching dishes found</p>
            <p className="text-sm text-[#525B63] mt-2">
              Try another search term or view all menu categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('all');
              }}
              className="mt-5 px-5 py-2.5 text-sm font-medium bg-[#16425B] text-white hover:bg-[#0F2F42] transition-colors cursor-pointer"
            >
              Show All Categories
            </button>
          </div>
        ) : (
          filteredCategories.map(({ category, items: catItems }) => (
            <div key={category.id}>
              <div className="pb-4 mb-8 border-b border-[#181E24]/20 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-editorial text-3xl font-semibold text-[#181E24]">
                    {category.name}
                  </h2>
                  {category.description && (
                    <p className="text-sm text-[#525B63] mt-1">{category.description}</p>
                  )}
                </div>
                <span className="text-xs font-mono text-[#525B63] tabular-nums">
                  {catItems.length} {catItems.length === 1 ? 'item' : 'items'}
                </span>
              </div>

              {catItems.length === 0 ? (
                <p className="text-sm text-[#525B63] italic py-4">
                  No items listed in this category yet. Please ask our staff for today&apos;s
                  selection.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-8">
                  {catItems.map((item) => (
                    <article
                      key={item.id}
                      className={`flex flex-col sm:flex-row gap-5 pb-8 border-b border-[#DDE0DA] ${
                        item.isAvailable ? '' : 'opacity-70'
                      }`}
                    >
                      {item.imageUrl ? (
                        <div className="w-full sm:w-36 aspect-[4/3] shrink-0 bg-[#F0F1EE] overflow-hidden">
                          <ResilientImage
                            src={item.imageUrl}
                            alt={item.name}
                            fallbackTitle={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : null}
                      <div className="flex-1 flex flex-col justify-between min-w-0">
                        <div>
                          <div className="flex items-start justify-between gap-4">
                            <h3 className="font-editorial text-2xl font-semibold text-[#181E24] leading-snug">
                              {item.name}
                            </h3>
                            <span className="font-mono text-sm text-[#181E24] whitespace-nowrap shrink-0 tabular-nums pt-1">
                              {formatPrice(item.price)}
                            </span>
                          </div>
                          {item.description && (
                            <p className="text-sm text-[#525B63] leading-relaxed mt-2">
                              {item.description}
                            </p>
                          )}
                        </div>
                        <p className="text-xs mt-3">
                          <span className="text-[#525B63]">{category.name}</span>
                          <span aria-hidden="true" className="mx-1.5 text-[#9AA4AC]">·</span>
                          <span
                            className={
                              item.isAvailable
                                ? 'text-[#445548] font-medium'
                                : 'text-[#9B2C2C] font-medium'
                            }
                          >
                            {item.isAvailable ? 'Available' : 'Unavailable'}
                          </span>
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          ))
        )}

        {/* Bottom CTA */}
        <div className="pt-4 border-t border-[#DDE0DA] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-sm text-[#525B63]">
            Have dietary requests or planning a group dinner? Note them when booking your table.
          </p>
          <a
            href="/reservations"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/reservations');
            }}
            className="inline-flex items-center justify-center px-6 py-3 bg-[#16425B] text-white text-sm font-medium hover:bg-[#0F2F42] transition-colors whitespace-nowrap shrink-0"
          >
            Reserve a Table
          </a>
        </div>
      </section>
    </div>
  );
}
