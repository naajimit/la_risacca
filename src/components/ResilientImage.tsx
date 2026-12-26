import { useState } from 'react';
import { UtensilsCrossed } from 'lucide-react';
import { safeImageSrc } from '../lib/safeUrl';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
}

export function ResilientImage({
  src,
  alt,
  className = '',
  fallbackTitle,
  loading = 'lazy',
}: ResilientImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = safeImageSrc(src);

  if (!validSrc || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#E9EFF2] text-[#16425B] px-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <UtensilsCrossed className="w-7 h-7 opacity-45 mb-2" strokeWidth={1.5} />
        {fallbackTitle && (
          <span className="font-editorial text-lg text-[#181E24] leading-snug">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={validSrc}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
