import { ArrowUpRight, Mail, MapPin, Phone } from 'lucide-react';
import { OpeningHours, SiteSettings } from '../types';
import { safeHref } from '../lib/safeUrl';

interface ContactPageProps {
  settings: SiteSettings;
  onNavigate: (path: string) => void;
}

const DAY_LABELS: Array<[keyof OpeningHours, string]> = [
  ['monday', 'Monday'],
  ['tuesday', 'Tuesday'],
  ['wednesday', 'Wednesday'],
  ['thursday', 'Thursday'],
  ['friday', 'Friday'],
  ['saturday', 'Saturday'],
  ['sunday', 'Sunday'],
];

export function ContactPage({ settings, onNavigate }: ContactPageProps) {
  const hasAnyHours = DAY_LABELS.some(
    ([key]) => settings.openingHours?.[key]?.trim().length > 0
  );

  return (
    <div className="bg-[#F8F8F6] min-h-[70vh]">
      <section className="bg-white border-b border-[#DDE0DA]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
          <p className="text-xs font-medium text-[#525B63] mb-2">
            {settings.restaurantName} · Pantelleria, Sicily
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#181E24] leading-tight">
            Contact & Location
          </h1>
          <p className="text-base text-[#525B63] max-w-2xl mt-3">
            Find us at {settings.address} or reach out directly by phone, email, or social media.
          </p>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Primary Contact Info */}
          <div className="lg:col-span-7 space-y-8">
            <div className="bg-white border border-[#DDE0DA] p-6 sm:p-10 space-y-8">
              <div className="flex items-start gap-4 pb-6 border-b border-[#DDE0DA]">
                <MapPin className="w-5 h-5 text-[#16425B] shrink-0 mt-1" strokeWidth={1.75} />
                <div>
                  <h2 className="font-sans text-xs font-semibold tracking-wider text-[#525B63] mb-1">
                    Address
                  </h2>
                  <p className="text-lg font-medium text-[#181E24]">{settings.address}</p>
                  <a
                    href={safeHref(settings.googleMapsUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 mt-2 text-sm font-medium text-[#16425B] underline underline-offset-4 hover:text-[#0F2F42]"
                  >
                    Google Map
                    <ArrowUpRight className="w-4 h-4" />
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-4 pb-6 border-b border-[#DDE0DA]">
                <Phone className="w-5 h-5 text-[#16425B] shrink-0 mt-1" strokeWidth={1.75} />
                <div>
                  <h2 className="font-sans text-xs font-semibold tracking-wider text-[#525B63] mb-1">
                    Telephone
                  </h2>
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                    className="text-lg font-medium text-[#181E24] hover:text-[#16425B] transition-colors tabular-nums"
                  >
                    {settings.phone}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-4 pb-6 border-b border-[#DDE0DA]">
                <Mail className="w-5 h-5 text-[#16425B] shrink-0 mt-1" strokeWidth={1.75} />
                <div>
                  <h2 className="font-sans text-xs font-semibold tracking-wider text-[#525B63] mb-1">
                    Email
                  </h2>
                  <a
                    href={`mailto:${settings.email}`}
                    className="text-lg font-medium text-[#181E24] hover:text-[#16425B] transition-colors break-all"
                  >
                    {settings.email}
                  </a>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h2 className="font-sans text-xs font-semibold tracking-wider text-[#525B63] mb-2">
                    Social Channels
                  </h2>
                  <div className="flex flex-col gap-2 text-sm">
                    {settings.instagramUrl && (
                      <a
                        href={safeHref(settings.instagramUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#16425B] hover:text-[#0F2F42] font-medium"
                      >
                        Instagram
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                    {settings.facebookUrl && (
                      <a
                        href={safeHref(settings.facebookUrl)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#16425B] hover:text-[#0F2F42] font-medium"
                      >
                        Facebook
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
                <div>
                  <h2 className="font-sans text-xs font-semibold tracking-wider text-[#525B63] mb-2">
                    Cuisine & Price Range
                  </h2>
                  <p className="text-sm text-[#181E24] leading-relaxed">
                    {settings.cuisines.join(', ')}
                  </p>
                  <p className="text-sm text-[#525B63] mt-1 tabular-nums">
                    Average price: {settings.averagePrice}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Opening Hours & Location Link Card */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white border border-[#DDE0DA] p-6 sm:p-8">
              <h2 className="font-editorial text-2xl font-semibold text-[#181E24] mb-4">
                Opening Hours
              </h2>
              {hasAnyHours ? (
                <dl className="divide-y divide-[#DDE0DA] text-sm">
                  {DAY_LABELS.map(([key, label]) => {
                    const value = settings.openingHours[key]?.trim();
                    return (
                      <div key={key} className="py-2.5 flex items-center justify-between gap-4">
                        <dt className="text-[#525B63]">{label}</dt>
                        <dd className="font-mono text-[#181E24] tabular-nums text-right">
                          {value || '—'}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              ) : (
                <p className="text-sm text-[#525B63] leading-relaxed">
                  Current opening hours are confirmed directly by the restaurant. Please call{' '}
                  <a
                    href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                    className="text-[#16425B] font-medium hover:text-[#0F2F42] tabular-nums"
                  >
                    {settings.phone}
                  </a>{' '}
                  before your visit.
                </p>
              )}
              {settings.openingHoursNote && (
                <p className="text-xs text-[#525B63] mt-4 pt-3 border-t border-[#DDE0DA]">
                  {settings.openingHoursNote}
                </p>
              )}
            </div>

            <div className="bg-[#16425B] text-white p-6 sm:p-8 space-y-4">
              <h2 className="font-editorial text-2xl font-semibold">
                Plan Your Visit
              </h2>
              <p className="text-sm text-white/85 leading-relaxed">
                Open our location on{' '}
                <a
                  href={safeHref(settings.googleMapsUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 text-white font-medium hover:text-[#B8D4E3]"
                >
                  Google Map
                </a>{' '}
                for directions to Via Milano 18, Pantelleria.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/reservations')}
                className="w-full py-3 bg-white text-[#16425B] text-sm font-semibold hover:bg-[#F0F1EE] transition-colors cursor-pointer"
              >
                Reserve a Table
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
