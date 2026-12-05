'use client';

import { useEffect } from 'react';
import { IconX } from '@/components/icons';

/**
 * Dialog modal standar untuk form CRUD 2 kolom dan panel input.
 */
export default function Modal({
  open,
  title,
  subtitle,
  onClose,
  maxWidthClass = 'max-w-2xl',
  children,
}) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-[#14201C]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0"
        onClick={() => onClose?.()}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${maxWidthClass} rounded-2xl border border-[#C4A46A]/35 bg-[#F8F5EE] shadow-[0_24px_56px_-22px_rgba(20,32,28,0.45)]`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#C4A46A]/25 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#1B5140]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-[#52615B]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="cursor-pointer rounded-lg p-1.5 text-[#52615B] transition hover:bg-[#1B5140]/8 hover:text-[#1B5140]"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[80vh] overflow-y-auto overscroll-contain px-6 py-5">{children}</div>
      </div>
    </div>
  );
}
