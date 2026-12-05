'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { IconX } from '@/components/icons';

const ToastContext = createContext(null);

const VARIANT_STYLES = {
  success: 'border-[#1B5140]/30 bg-[#F8F5EE] text-[#1B5140]',
  error: 'border-rose-200 bg-rose-50 text-rose-800',
  warning: 'border-[#C4A46A]/45 bg-[#F2EEE4] text-[#7C5A21]',
  info: 'border-[#C4A46A]/35 bg-[#FCFBF8] text-[#1C2622]',
};

let toastSeq = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message, { type = 'info', duration = 4500 } = {}) => {
      if (!message) return;
      const id = ++toastSeq;
      setToasts((prev) => [...prev, { id, message, type }]);
      if (duration > 0) {
        setTimeout(() => removeToast(id), duration);
      }
    },
    [removeToast]
  );

  const api = useMemo(
    () => ({
      show: showToast,
      success: (msg, opts) => showToast(msg, { ...opts, type: 'success' }),
      error: (msg, opts) => showToast(msg, { ...opts, type: 'error' }),
      warning: (msg, opts) => showToast(msg, { ...opts, type: 'warning' }),
      info: (msg, opts) => showToast(msg, { ...opts, type: 'info' }),
    }),
    [showToast]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed right-4 top-4 z-[60] flex w-full max-w-sm flex-col gap-2"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg transition ${
              VARIANT_STYLES[toast.type] || VARIANT_STYLES.info
            }`}
          >
            <span className="leading-snug">{toast.message}</span>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Tutup notifikasi"
              className="mt-0.5 shrink-0 rounded p-0.5 opacity-70 transition hover:opacity-100"
            >
              <IconX className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast harus digunakan di dalam ToastProvider.');
  }
  return ctx;
}
