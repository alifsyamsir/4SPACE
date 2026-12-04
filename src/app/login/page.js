'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import { extractFormErrors } from '@/lib/api/client';
import { FormField, getFieldError, inputClassName } from '@/components/ui/FormField';
import { IconBuilding, IconEye, IconEyeOff } from '@/components/icons';

function getSafeRedirect(rawRedirect) {
  if (!rawRedirect || typeof rawRedirect !== 'string') return '/dashboard';
  if (!rawRedirect.startsWith('/') || rawRedirect.startsWith('//') || rawRedirect.startsWith('/login')) {
    return '/dashboard';
  }
  return rawRedirect;
}

function resolvePostLoginRoute(role, redirectTarget) {
  if (role === 'tamu') {
    if (redirectTarget.startsWith('/reservasi/baru')) {
      return '/portal-tamu?tab=booking';
    }
    if (redirectTarget.startsWith('/portal-tamu')) {
      return redirectTarget;
    }
    return '/portal-tamu';
  }
  if (redirectTarget.startsWith('/portal-tamu')) {
    return '/dashboard';
  }
  return redirectTarget || '/dashboard';
}

function LoginForm() {
  const { user, isLoading: isAuthLoading, login } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const redirectTarget = getSafeRedirect(searchParams.get('redirect'));

  useEffect(() => {
    if (!isAuthLoading && user) {
      router.replace(resolvePostLoginRoute(user.role, redirectTarget));
    }
  }, [isAuthLoading, user, router, redirectTarget]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const clientErrors = {};
    if (!username.trim()) clientErrors.username = 'Username wajib diisi.';
    if (!password) clientErrors.password = 'Password wajib diisi.';

    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const res = await login({ username: username.trim(), password });
      toast.success(`Selamat datang, ${res.data?.full_name || res.data?.username}!`);
      router.replace(resolvePostLoginRoute(res.data?.role, redirectTarget));
    } catch (err) {
      const parsed = extractFormErrors(err);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setFieldErrors(parsed.fieldErrors);
      } else {
        setFormError(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow-sm">
            <IconBuilding className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-800">4SPACE</h1>
          <p className="mt-1 text-sm text-slate-500">Sistem Reservasi &amp; Operasional Hotel &amp; Homestay</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="mb-6">
            <h2 className="text-lg font-semibold text-slate-800">Masuk ke Sistem</h2>
            <p className="mt-1 text-sm text-slate-500">
              Masuk menggunakan akun Tamu, Resepsionis, atau Admin yang terdaftar.
            </p>
          </div>

          {redirectTarget.startsWith('/reservasi') && (
            <div className="mb-5 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-sm text-indigo-800">
              Untuk melakukan reservasi kamar, silakan masuk menggunakan akun Tamu Anda atau buat akun baru.
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <FormField
              label="Username"
              htmlFor="username"
              required
              error={getFieldError(fieldErrors, 'username')}
            >
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoFocus
                placeholder="Masukkan username Anda"
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (fieldErrors.username) {
                    setFieldErrors((prev) => ({ ...prev, username: '' }));
                  }
                }}
                aria-invalid={Boolean(getFieldError(fieldErrors, 'username'))}
                className={inputClassName(Boolean(getFieldError(fieldErrors, 'username')))}
              />
            </FormField>

            <FormField
              label="Password"
              htmlFor="password"
              required
              error={getFieldError(fieldErrors, 'password')}
            >
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Masukkan password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: '' }));
                    }
                  }}
                  aria-invalid={Boolean(getFieldError(fieldErrors, 'password'))}
                  className={inputClassName(Boolean(getFieldError(fieldErrors, 'password')), 'pr-10')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-slate-600"
                >
                  {showPassword ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                </button>
              </div>
            </FormField>

            <button
              type="submit"
              disabled={isSubmitting || isAuthLoading}
              className="mt-2 flex w-full items-center justify-center rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Memverifikasi...' : 'Masuk'}
            </button>
          </form>

          <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 text-center">
            <p className="text-xs text-slate-500">
              Belum memiliki akun tamu untuk membooking kamar?
            </p>
            <Link
              href="/register"
              className="inline-flex w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Daftar Akun Tamu Baru
            </Link>
            <Link
              href="/"
              className="inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Masuk sebagai Pengunjung (Guest · Read-Only)
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          4SPACE Hospitality Management &middot; Portal Tamu, Guest &amp; Operasional
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
          Memuat halaman login...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
