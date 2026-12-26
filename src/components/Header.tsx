import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';

interface HeaderProps {
  restaurantName: string;
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_LINKS = [
  { label: 'Home', path: '/' },
  { label: 'Menu', path: '/menu' },
  { label: 'About Us', path: '/about' },
  { label: 'Gallery', path: '/gallery' },
  { label: 'Contact', path: '/contact' },
];

export function Header({ restaurantName, currentPath, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [currentPath]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    e.preventDefault();
    onNavigate(path);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F8F8F6]/95 backdrop-blur-sm border-b border-[#DDE0DA]">
      <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="/"
          onClick={(e) => handleLinkClick(e, '/')}
          className="font-editorial text-2xl sm:text-[26px] font-semibold tracking-tight text-[#181E24] whitespace-nowrap shrink-0"
        >
          {restaurantName}
        </a>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#525B63]"
        >
          {NAV_LINKS.map((link) => {
            const active = currentPath === link.path;
            return (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => handleLinkClick(e, link.path)}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b ${
                  active
                    ? 'text-[#16425B] border-[#16425B]'
                    : 'border-transparent hover:text-[#181E24] hover:border-[#DDE0DA]'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <a
            href="/reservations"
            onClick={(e) => handleLinkClick(e, '/reservations')}
            className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#16425B] hover:bg-[#0F2F42] transition-colors whitespace-nowrap shrink-0"
          >
            Reserve a Table
          </a>
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#181E24] hover:bg-[#F0F1EE] transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#DDE0DA] bg-[#F8F8F6]">
          <nav aria-label="Mobile" className="px-5 py-4 flex flex-col gap-1">
            {NAV_LINKS.map((link) => {
              const active = currentPath === link.path;
              return (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => handleLinkClick(e, link.path)}
                  className={`min-h-[44px] flex items-center text-base font-medium border-b border-[#DDE0DA]/60 last:border-b-0 ${
                    active ? 'text-[#16425B]' : 'text-[#181E24]'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
            <a
              href="/reservations"
              onClick={(e) => handleLinkClick(e, '/reservations')}
              className="mt-3 min-h-[44px] inline-flex items-center justify-center bg-[#16425B] text-white text-sm font-medium hover:bg-[#0F2F42] transition-colors"
            >
              Reserve a Table
            </a>
          </nav>
        </div>
      )}
    </header>
  );
}
