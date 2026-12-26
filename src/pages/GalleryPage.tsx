import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { GalleryImage, SiteSettings } from '../types';
import { ResilientImage } from '../components/ResilientImage';

interface GalleryPageProps {
  settings: SiteSettings;
  images: GalleryImage[];
}

export function GalleryPage({ settings, images }: GalleryPageProps) {
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    images.forEach((img) => {
      if (img.category) set.add(img.category);
    });
    return ['All', ...Array.from(set)];
  }, [images]);

  const filtered = useMemo(() => {
    if (activeCategory === 'All') return images;
    return images.filter((img) => img.category === activeCategory);
  }, [images, activeCategory]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((i) => (i === null ? null : (i + 1) % filtered.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((i) =>
          i === null ? null : (i - 1 + filtered.length) % filtered.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, filtered.length]);

  const activeImage = lightboxIndex !== null ? filtered[lightboxIndex] : null;

  return (
    <div className="bg-[#F8F8F6] min-h-[70vh]">
      <section className="bg-white border-b border-[#DDE0DA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <p className="text-xs font-medium text-[#525B63] mb-2">
            {settings.restaurantName} · Photography
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#181E24] leading-tight">
            Gallery
          </h1>
          <p className="text-base text-[#525B63] max-w-2xl mt-3">
            A visual glimpse into our kitchen and coastal atmosphere in Pantelleria, Sicily.
          </p>

          {categories.length > 2 && (
            <div className="mt-8 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Gallery categories">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={activeCategory === cat}
                  onClick={() => {
                    setActiveCategory(cat);
                    setLightboxIndex(null);
                  }}
                  className={`px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeCategory === cat
                      ? 'bg-[#16425B] text-white'
                      : 'bg-[#F0F1EE] text-[#181E24] hover:bg-[#E3E6E0]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
        {filtered.length === 0 ? (
          <div className="bg-white border border-[#DDE0DA] py-16 text-center px-6">
            <p className="font-editorial text-2xl text-[#181E24]">No photos in this gallery yet</p>
            <p className="text-sm text-[#525B63] mt-2">
              Photos added in the Admin Panel will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((img, idx) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setLightboxIndex(idx)}
                className="group text-left bg-white border border-[#DDE0DA] overflow-hidden flex flex-col cursor-pointer hover:border-[#16425B]/50 transition-colors"
              >
                <div className="aspect-[4/3] w-full bg-[#F0F1EE] overflow-hidden">
                  <ResilientImage
                    src={img.imageUrl}
                    alt={img.title}
                    fallbackTitle={img.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-xs text-[#525B63]">{img.category}</p>
                  <h2 className="font-editorial text-2xl font-semibold text-[#181E24] leading-snug">
                    {img.title}
                  </h2>
                  {img.caption && (
                    <p className="text-sm text-[#525B63] line-clamp-2">{img.caption}</p>
                  )}
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Keyboard-accessible Lightbox */}
      {activeImage && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeImage.title}
          className="fixed inset-0 z-50 bg-[#0D1419]/92 flex flex-col items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxIndex(null)}
            aria-label="Close photo viewer"
            className="absolute top-4 right-4 w-11 h-11 flex items-center justify-center text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>

          {filtered.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + filtered.length) % filtered.length);
                }}
                className="absolute left-3 sm:left-6 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-white bg-black/30 hover:bg-black/50 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
              <button
                type="button"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % filtered.length);
                }}
                className="absolute right-3 sm:right-6 top-1/2 -translate-y-1/2 w-11 h-11 flex items-center justify-center text-white bg-black/30 hover:bg-black/50 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            </>
          )}

          <div
            className="max-w-5xl w-full flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full max-h-[75vh] flex items-center justify-center overflow-hidden bg-black/20">
              <ResilientImage
                src={activeImage.imageUrl}
                alt={activeImage.title}
                fallbackTitle={activeImage.title}
                loading="eager"
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
            <div className="mt-4 text-center text-white max-w-2xl px-4">
              <p className="font-editorial text-2xl font-semibold">{activeImage.title}</p>
              {activeImage.caption && (
                <p className="text-sm text-white/80 mt-1">{activeImage.caption}</p>
              )}
              <p className="text-xs font-mono text-white/60 mt-2 tabular-nums">
                {lightboxIndex + 1} / {filtered.length}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
