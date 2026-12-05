'use client';

import { useEffect, useRef, useState } from 'react';

const VARIANT_STYLES = {
  light: {
    container:
      'border-[#C4A46A]/28 bg-[#FCFBF8] text-[#1C2622] shadow-[0_6px_22px_-16px_rgba(27,81,64,0.16)] hover:border-[#1B5140]/40 hover:shadow-[0_14px_30px_-16px_rgba(27,81,64,0.22)]',
    spotlightColor: 'rgba(27, 81, 64, 0.08)',
    borderSpotlight: 'rgba(196, 164, 106, 0.4)',
  },
  warm: {
    container:
      'border-[#C4A46A]/35 bg-[#F2EEE4] text-[#1C2622] shadow-[0_6px_22px_-16px_rgba(27,81,64,0.16)] hover:border-[#C4A46A]/65 hover:shadow-[0_14px_30px_-16px_rgba(196,164,106,0.25)]',
    spotlightColor: 'rgba(196, 164, 106, 0.16)',
    borderSpotlight: 'rgba(196, 164, 106, 0.5)',
  },
  dark: {
    container:
      'border-[#1B5140] bg-[#1B5140] text-[#F2EEE4] shadow-[0_16px_36px_-18px_rgba(20,32,28,0.55)] hover:border-[#C4A46A]/60',
    spotlightColor: 'rgba(223, 200, 150, 0.15)',
    borderSpotlight: 'rgba(223, 200, 150, 0.45)',
  },
};

/**
 * Kartu Interaktif bertema hotel dengan efek Spotlight mengikuti kursor
 * serta feedback Tactile Action saat disentuh/ditekan.
 */
export function HotelSpotlightCard({
  children,
  variant = 'light',
  className = '',
  interactive = true,
  spotlightColor,
  onClick,
}) {
  const cardRef = useRef(null);
  const style = VARIANT_STYLES[variant] || VARIANT_STYLES.light;
  const glowColor = spotlightColor || style.spotlightColor;

  const handlePointerMove = (e) => {
    if (e.pointerType === 'touch') return;
    const node = cardRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    node.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    node.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
    node.style.setProperty('--spot-opacity', '1');
  };

  const handlePointerLeave = () => {
    const node = cardRef.current;
    if (!node) return;
    node.style.setProperty('--spot-opacity', '0');
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick}
      style={{
        '--spot-x': '50%',
        '--spot-y': '50%',
        '--spot-opacity': '0',
      }}
      className={`group relative overflow-hidden rounded-2xl border transition-[border-color,box-shadow] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        interactive ? 'active:scale-[0.995]' : ''
      } ${onClick ? 'cursor-pointer' : ''} ${style.container} ${className}`}
    >
      {/* Lapisan Spotlight radial mengikuti pointer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          opacity: 'var(--spot-opacity)',
          background: `radial-gradient(360px circle at var(--spot-x) var(--spot-y), ${glowColor}, transparent 68%)`,
        }}
      />

      {/* Kilau tepi halus di sekitar kursor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
        style={{
          opacity: 'var(--spot-opacity)',
          boxShadow: `inset 0 0 0 1px ${style.borderSpotlight}`,
          maskImage:
            'radial-gradient(240px circle at var(--spot-x) var(--spot-y), #000 0%, transparent 75%)',
          WebkitMaskImage:
            'radial-gradient(240px circle at var(--spot-x) var(--spot-y), #000 0%, transparent 75%)',
        }}
      />

      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}

const TACTILE_VARIANTS = {
  primary: 'btn-4space-primary',
  concierge:
    'bg-[#1B5140] text-[#F2EEE4] border border-[#1B5140] hover:bg-[#133B2E] shadow-[0_8px_20px_-12px_rgba(27,81,64,0.5)]',
  secondary: 'btn-4space-secondary',
  darkGhost:
    'bg-[#14201C]/80 text-[#F2EEE4] border border-[#C4A46A]/45 hover:bg-[#14201C]',
};

/**
 * Tombol dengan interaksi responsif yang selaras dengan design system 4SPACE.
 */
export function TactileActionButton({
  children,
  variant = 'primary',
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`tactile-press inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-[#1B5140] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-55 ${
        TACTILE_VARIANTS[variant] || TACTILE_VARIANTS.primary
      } ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

/**
 * Pembungkus animasi halus saat elemen masuk ke viewport ketika scroll.
 */
export function RevealOnScroll({ children, className = '', delayMs = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -30px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delayMs}ms` }}
      className={`transition-all duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible ? 'translate-y-0 opacity-100' : 'translate-y-5 opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}
