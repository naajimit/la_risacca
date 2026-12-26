import { ArrowRight } from 'lucide-react';
import { GalleryImage, MenuCategory, MenuItem, SiteSettings } from '../types';
import { ResilientImage } from '../components/ResilientImage';
import { formatPrice, safeHref } from '../lib/safeUrl';

interface HomePageProps {
  settings: SiteSettings;
  categories: MenuCategory[];
  menuItems: MenuItem[];
  gallery: GalleryImage[];
  onNavigate: (path: string) => void;
}

export function HomePage({
  settings,
  categories,
  menuItems,
  gallery,
  onNavigate,
}: HomePageProps) {
  const featured = menuItems.filter((item) => item.isFeatured).slice(0, 4);
  const displayedFeatured = featured.length > 0 ? featured : menuItems.slice(0, 4);
  const previewGallery = gallery.slice(0, 5);
  const categoryNameById = new Map(categories.map((c) => [c.id, c.name]));

  const navClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="bg-[#F8F8F6]">
      {/* Hero Section */}
      <section className="relative w-full min-h-[78vh] max-h-[820px] flex items-end bg-[#181E24] overflow-hidden">
        <ResilientImage
          src={settings.heroImage}
          alt={`${settings.restaurantName} in Pantelleria, Sicily`}
          fallbackTitle={settings.restaurantName}
          loading="eager"
          className="absolute inset-0 w-full h-full object-cover object-center"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#0D1419]/85 via-[#0D1419]/35 to-[#0D1419]/15"
        />
        <div className="relative z-10 max-w-7xl mx-auto w-full px-5 sm:px-8 pb-14 sm:pb-20 pt-28">
          <div className="max-w-2xl space-y-5">
            {settings.heroEyebrow && (
              <p className="text-sm font-medium tracking-wide text-white/90">
                {settings.heroEyebrow}
              </p>
            )}
            <h1 className="font-editorial text-[clamp(2.5rem,5vw,4.25rem)] font-semibold leading-[1.06] text-white [text-wrap:balance]">
              {settings.heroTitle}
            </h1>
            <p className="text-base sm:text-lg text-white/90 leading-relaxed max-w-xl">
              {settings.heroSubtitle}
            </p>
            <div className="pt-2 flex flex-wrap items-center gap-4">
              <a
                href="/reservations"
                onClick={(e) => navClick(e, '/reservations')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-white text-[#181E24] text-sm font-semibold hover:bg-[#F0F1EE] transition-colors whitespace-nowrap shrink-0"
              >
                Reserve a Table
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="/menu"
                onClick={(e) => navClick(e, '/menu')}
                className="inline-flex items-center justify-center px-6 py-3.5 border border-white/60 text-white text-sm font-medium hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                Explore Menu
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Quiet Factual Info Strip */}
      <section className="bg-white border-b border-[#DDE0DA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 text-sm">
          <div>
            <p className="text-xs text-[#525B63] mb-1">Location</p>
            <p className="font-medium text-[#181E24]">
              {settings.address} ·{' '}
              <a
                href={safeHref(settings.googleMapsUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#16425B] underline underline-offset-4 hover:text-[#0F2F42]"
              >
                Google Map
              </a>
            </p>
          </div>
          <div>
            <p className="text-xs text-[#525B63] mb-1">Cuisine</p>
            <p className="font-medium text-[#181E24]">{settings.cuisines.join(' · ')}</p>
          </div>
          <div>
            <p className="text-xs text-[#525B63] mb-1">Average Price</p>
            <p className="font-medium text-[#181E24] tabular-nums">{settings.averagePrice}</p>
          </div>
          <div>
            <p className="text-xs text-[#525B63] mb-1">Reservations</p>
            <a
              href={`tel:${settings.phone.replace(/\s+/g, '')}`}
              className="font-medium text-[#16425B] hover:text-[#0F2F42] tabular-nums"
            >
              {settings.phone}
            </a>
          </div>
        </div>
      </section>

      {/* Restaurant Introduction */}
      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold text-[#181E24] leading-[1.1] [text-wrap:balance]">
              {settings.introTitle}
            </h2>
            <p className="text-base text-[#525B63] leading-[1.75] max-w-[62ch]">
              {settings.introBody}
            </p>
            <div className="pt-2 flex items-center gap-6 text-sm font-medium">
              <a
                href="/about"
                onClick={(e) => navClick(e, '/about')}
                className="text-[#16425B] hover:text-[#0F2F42] inline-flex items-center gap-2 border-b border-[#16425B] pb-0.5"
              >
                About {settings.restaurantName}
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href={safeHref(settings.googleMapsUrl)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#525B63] hover:text-[#181E24] transition-colors"
              >
                Google Map
              </a>
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="aspect-[4/3] lg:aspect-auto lg:h-full min-h-[340px] bg-[#E9EFF2] overflow-hidden">
              <ResilientImage
                src={settings.aboutImage}
                alt={`Dining space at ${settings.restaurantName}`}
                fallbackTitle={settings.restaurantName}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Featured Food Items */}
      {displayedFeatured.length > 0 && (
        <section className="bg-white border-y border-[#DDE0DA]">
          <div className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-12">
              <div className="space-y-2">
                <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#181E24]">
                  From the Kitchen
                </h2>
                <p className="text-sm text-[#525B63]">
                  Selected dishes across seafood, pasta, pizza, and Sicilian sweets.
                </p>
              </div>
              <a
                href="/menu"
                onClick={(e) => navClick(e, '/menu')}
                className="text-sm font-medium text-[#16425B] hover:text-[#0F2F42] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b border-[#16425B] pb-0.5 self-start sm:self-auto"
              >
                View Full Menu
                <ArrowRight className="w-4 h-4" />
              </a>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
              {displayedFeatured.map((item) => (
                <article key={item.id} className="flex flex-col">
                  <div className="aspect-[4/3] bg-[#F0F1EE] overflow-hidden mb-4">
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.name}
                      fallbackTitle={item.name}
                      className="w-full h-full object-cover transition-transform duration-500 hover:scale-[1.03]"
                    />
                  </div>
                  <div className="text-xs text-[#525B63] mb-1.5">
                    <span>{categoryNameById.get(item.categoryId) || 'Menu'}</span>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span className={item.isAvailable ? 'text-[#445548]' : 'text-[#9B2C2C]'}>
                      {item.isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  </div>
                  <h3 className="font-editorial text-2xl font-semibold text-[#181E24] leading-snug">
                    {item.name}
                  </h3>
                  <p className="text-sm text-[#525B63] leading-relaxed mt-2 line-clamp-3 flex-1">
                    {item.description}
                  </p>
                  <p className="font-mono text-xs text-[#181E24] mt-4 pt-3 border-t border-[#DDE0DA] tabular-nums">
                    {formatPrice(item.price)}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Food Photo Gallery Preview */}
      {previewGallery.length > 0 && (
        <section className="max-w-7xl mx-auto px-5 sm:px-8 py-20 sm:py-24">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div className="space-y-2">
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#181E24]">
                Gallery
              </h2>
              <p className="text-sm text-[#525B63]">
                Moments from the table and coastal dining room in Pantelleria.
              </p>
            </div>
            <a
              href="/gallery"
              onClick={(e) => navClick(e, '/gallery')}
              className="text-sm font-medium text-[#16425B] hover:text-[#0F2F42] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border-b border-[#16425B] pb-0.5 self-start sm:self-auto"
            >
              View All Photos
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4">
            {previewGallery.map((photo, idx) => {
              const spanClass =
                idx === 0
                  ? 'lg:col-span-6 aspect-[16/10]'
                  : idx === 1
                    ? 'lg:col-span-6 aspect-[16/10]'
                    : 'lg:col-span-4 aspect-[4/3]';
              return (
                <a
                  key={photo.id}
                  href="/gallery"
                  onClick={(e) => navClick(e, '/gallery')}
                  className={`group relative bg-[#F0F1EE] overflow-hidden block ${spanClass}`}
                >
                  <ResilientImage
                    src={photo.imageUrl}
                    alt={photo.title}
                    fallbackTitle={photo.title}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                  <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/70 via-black/25 to-transparent">
                    <p className="text-sm font-medium text-white">{photo.title}</p>
                    {photo.caption && (
                      <p className="text-xs text-white/80 line-clamp-1">{photo.caption}</p>
                    )}
                  </div>
                </a>
              );
            })}
          </div>
        </section>
      )}

      {/* Reservation CTA Band */}
      <section className="bg-[#16425B] text-white">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-editorial text-3xl sm:text-5xl font-semibold leading-tight [text-wrap:balance]">
              {settings.reservationBannerTitle}
            </h2>
            <p className="text-base text-white/85 leading-relaxed">
              {settings.reservationBannerSubtitle}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <a
              href="/reservations"
              onClick={(e) => navClick(e, '/reservations')}
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-white text-[#16425B] text-sm font-semibold hover:bg-[#F0F1EE] transition-colors whitespace-nowrap shrink-0"
            >
              Reserve a Table
              <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href={`tel:${settings.phone.replace(/\s+/g, '')}`}
              className="inline-flex items-center justify-center px-6 py-3.5 border border-white/50 text-white text-sm font-medium hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 tabular-nums"
            >
              {settings.phone}
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
