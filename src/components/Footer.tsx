import { SiteSettings } from '../types';
import { safeHref } from '../lib/safeUrl';

interface FooterProps {
  settings: SiteSettings;
  onNavigate: (path: string) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
  };

  const year = new Date().getFullYear();

  return (
    <footer className="bg-[#181E24] text-[#F0F1EE] border-t border-[#181E24]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-12 border-b border-white/10">
          <div className="md:col-span-5 space-y-4">
            <a
              href="/"
              onClick={(e) => handleNav(e, '/')}
              className="font-editorial text-3xl font-semibold text-white inline-block"
            >
              {settings.restaurantName}
            </a>
            <p className="text-sm text-[#C7CDD1] max-w-sm leading-relaxed">
              {settings.cuisines.join(' · ')}
            </p>
            {settings.averagePrice && (
              <p className="text-xs text-[#9AA4AC] tabular-nums">
                Average price: {settings.averagePrice}
              </p>
            )}
          </div>

          <div className="md:col-span-3 space-y-3">
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#9AA4AC]">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                ['Home', '/'],
                ['Menu', '/menu'],
                ['About Us', '/about'],
                ['Gallery', '/gallery'],
                ['Reservations', '/reservations'],
                ['Contact & Location', '/contact'],
              ].map(([label, path]) => (
                <li key={path}>
                  <a
                    href={path}
                    onClick={(e) => handleNav(e, path)}
                    className="text-[#E0E4E7] hover:text-white transition-colors"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h3 className="font-sans text-xs font-semibold tracking-wider text-[#9AA4AC]">
              Visit & Contact
            </h3>
            <div className="space-y-2 text-sm text-[#E0E4E7] leading-relaxed">
              <p>{settings.address}</p>
              <p>
                <a
                  href={`tel:${settings.phone.replace(/\s+/g, '')}`}
                  className="hover:text-white transition-colors tabular-nums"
                >
                  {settings.phone}
                </a>
              </p>
              <p>
                <a
                  href={`mailto:${settings.email}`}
                  className="hover:text-white transition-colors break-all"
                >
                  {settings.email}
                </a>
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <a
                  href={safeHref(settings.googleMapsUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline underline-offset-4 text-white hover:text-[#B8D4E3] transition-colors"
                >
                  Google Map
                </a>
                {settings.instagramUrl && (
                  <a
                    href={safeHref(settings.instagramUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#C7CDD1] hover:text-white transition-colors"
                  >
                    Instagram
                  </a>
                )}
                {settings.facebookUrl && (
                  <a
                    href={safeHref(settings.facebookUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#C7CDD1] hover:text-white transition-colors"
                  >
                    Facebook
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#9AA4AC]">
          <p>
            © {year} {settings.restaurantName}. Pantelleria, Sicily, Italy.
          </p>
          <p>{settings.address}</p>
        </div>
      </div>
    </footer>
  );
}
