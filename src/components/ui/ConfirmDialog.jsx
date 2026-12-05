'use client';

import { useEffect } from 'react';

/**
 * Dialog konfirmasi reusable untuk aksi krusial (check-in, check-out, pembatalan, hapus).
 */
export default function ConfirmDialog({
  open,
  title,
  description,
  variant = 'primary',
  confirmLabel = 'Konfirmasi',
  cancelLabel = 'Batal',
  isLoading = false,
  onConfirm,
  onCancel,
  children,
}) {
  useEffect(() => {
    if (!open || isLoading) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onCancel?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isLoading, onCancel]);

  if (!open) return null;

  const confirmClasses =
    variant === 'danger'
      ? 'btn-4space-danger'
      : 'btn-4space-primary';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-[#14201C]/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="fixed inset-0"
        onClick={() => !isLoading && onCancel?.()}
        aria-hidden="true"
      />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#C4A46A]/35 bg-[#F8F5EE] p-6 shadow-[0_24px_56px_-22px_rgba(20,32,28,0.45)]">
        <h3 className="text-lg font-semibold text-[#1B5140]">{title}</h3>
        {description && <p className="mt-2 text-sm leading-relaxed text-[#52615B]">{description}</p>}

        {children && <div className="mt-4">{children}</div>}

        <div className="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="btn-4space-secondary rounded-lg px-4 py-2 text-sm"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            className={`rounded-lg px-4 py-2 text-sm ${confirmClasses}`}
          >
            {isLoading ? 'Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
