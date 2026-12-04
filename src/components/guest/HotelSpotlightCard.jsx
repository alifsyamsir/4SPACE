'use client';

import { useEffect, useRef, useState } from 'react';

const VARIANT_STYLES = {
  light: {
    container:
      'border-slate-200/90 bg-white/95 text-slate-800 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] hover:border-emerald-300/90 hover:shadow-[0_18px_36px_-14px_rgba(5,150,105,0.18)]',
    spotlightColor: 'rgba(16, 185, 129, 0.13)',
    borderSpotlight: 'rgba(16, 185, 129, 0.35)',
  },
  warm: {
    container:
      'border-stone-200/90 bg-[#FDFCF9] text-slate-800 shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] hover:border-amber-300/90 hover:shadow-[0_18px_36px_-14px_rgba(217,119,6,0.16)]',
    spotlightColor: 'rgba(245, 158, 11, 0.13)',
    borderSpotlight: 'rgba(217, 119, 6, 0.35)',
  },
  dark: {
    container:
      'border-slate-700/80 bg-slate-900/85 text-white shadow-[0_18px_40px_-16px_rgba(2,6,23,0.75)] hover:border-emerald-400/50',
    spotlightColor: 'rgba(52, 211, 153, 0.16)',
    borderSpotlight: 'rgba(52, 211, 153, 0.4)',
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
      className={`group relative overflow-hidden rounded-2xl border transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        interactive ? 'hover:-translate-y-1 active:translate-y-0 active:scale-[0.99]' : ''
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
  primary:
    'bg-emerald-600 text-white border border-emerald-500 shadow-[0_4px_0_0_#047857,0_10px_20px_-8px_rgba(5,150,105,0.45)] hover:bg-emerald-500 active:shadow-[0_1px_0_0_#047857]',
  concierge:
    'bg-slate-900 text-white border border-slate-700 shadow-[0_4px_0_0_#020617,0_10px_20px_-8px_rgba(15,23,42,0.4)] hover:bg-emerald-700 hover:border-emerald-600 hover:shadow-[0_4px_0_0_#065f46,0_10px_20px_-8px_rgba(5,150,105,0.35)] active:shadow-[0_1px_0_0_#020617]',
  secondary:
    'bg-white text-slate-700 border border-slate-300 shadow-[0_3px_0_0_#cbd5e1] hover:bg-slate-50 hover:border-slate-400 active:shadow-[0_1px_0_0_#cbd5e1]',
  darkGhost:
    'bg-slate-800/80 text-slate-100 border border-slate-600/80 shadow-[0_3px_0_0_#0f172a] hover:bg-slate-700/90 active:shadow-[0_1px_0_0_#0f172a]',
};

/**
 * Tombol dengan sensasi tekan fisik (tactile depth) dan efek kilau halus.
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
      className={`tactile-press tactile-shine inline-flex items-center justify-center gap-2 rounded-xl font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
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
