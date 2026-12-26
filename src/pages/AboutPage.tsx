import { ArrowRight } from 'lucide-react';
import { SiteSettings } from '../types';
import { ResilientImage } from '../components/ResilientImage';
import { safeHref } from '../lib/safeUrl';

interface AboutPageProps {
  settings: SiteSettings;
  onNavigate: (path: string) => void;
}

export function AboutPage({ settings, onNavigate }: AboutPageProps) {
  const navClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div className="bg-[#F8F8F6] min-h-[70vh]">
      <section className="bg-white border-b border-[#DDE0DA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <p className="text-xs font-medium text-[#525B63] mb-2">
            About Us · Pantelleria, Sicily
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#181E24] leading-tight max-w-2xl [text-wrap:balance]">
            {settings.aboutTitle}
          </h1>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-16 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-stretch">
          <div className="lg:col-span-5">
            <div className="aspect-[3/4] lg:aspect-auto lg:h-full min-h-[380px] bg-[#E9EFF2] overflow-hidden">
              <ResilientImage
                src={settings.aboutImage}
                alt={`Inside ${settings.restaurantName}`}
                fallbackTitle={settings.restaurantName}
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center space-y-8">
            <div className="space-y-4">
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#181E24]">
                {settings.introTitle}
              </h2>
              <p className="text-base text-[#525B63] leading-[1.8] max-w-[65ch] whitespace-pre-line">
                {settings.aboutBody}
              </p>
              <p className="text-base text-[#525B63] leading-[1.8] max-w-[65ch]">
                {settings.introBody}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-8 border-t border-[#DDE0DA]">
              <div>
                <p className="text-xs text-[#525B63] mb-1">Cuisines Served</p>
                <p className="text-base font-medium text-[#181E24]">
                  {settings.cuisines.join(', ')}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#525B63] mb-1">Average Price</p>
                <p className="text-base font-medium text-[#181E24] tabular-nums">
                  {settings.averagePrice}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#525B63] mb-1">Address</p>
                <p className="text-base font-medium text-[#181E24]">
                  {settings.address}
                </p>
                <a
                  href={safeHref(settings.googleMapsUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#16425B] underline underline-offset-4 hover:text-[#0F2F42] inline-block mt-1"
                >
                  Google Map
                </a>
              </div>
              <div>
                <p className="text-xs text-[#525B63] mb-1">Direct Line</p>
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                  className="text-base font-medium text-[#16425B] hover:text-[#0F2F42] tabular-nums"
                >
                  {settings.phone}
                </a>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap items-center gap-4">
              <a
                href="/reservations"
                onClick={(e) => navClick(e, '/reservations')}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 bg-[#16425B] text-white text-sm font-medium hover:bg-[#0F2F42] transition-colors whitespace-nowrap shrink-0"
              >
                Reserve a Table
                <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="/menu"
                onClick={(e) => navClick(e, '/menu')}
                className="inline-flex items-center justify-center px-6 py-3.5 border border-[#181E24]/25 text-[#181E24] text-sm font-medium hover:border-[#181E24] transition-colors whitespace-nowrap shrink-0"
              >
                View Menu
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
