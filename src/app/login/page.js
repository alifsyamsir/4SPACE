'use client';

import { Suspense, useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import { extractFormErrors } from '@/lib/api/client';
import BrandLogo from '@/components/ui/BrandLogo';
import { FormField, getFieldError, inputClassName } from '@/components/ui/FormField';
import { IconEye, IconEyeOff } from '@/components/icons';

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
    if (!password) clientErrors.password = 'Kata sandi wajib diisi.';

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
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#F2EEE4] px-4 py-12 text-[#1C2622]">
      <Image
        src="/lp_beranda.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F2EEE4]/80 via-[#F2EEE4]/88 to-[#F2EEE4]/94 backdrop-blur-[2px]"
      />

      <div className="relative z-10 w-full max-w-md animate-hotel-fade-up">
        <div className="mb-7 flex flex-col items-center text-center">
          <BrandLogo size="lg" />
          <p className="mt-2 text-xs font-medium tracking-[0.14em] uppercase text-[#52615B]">
            Hotel &amp; Homestay
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[#C4A46A]/35 bg-[#F8F5EE]/96 p-6 shadow-[0_24px_56px_-24px_rgba(27,81,64,0.28)] backdrop-blur-sm sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#C4A46A]/70 to-transparent"
          />

          <div className="mb-6">
            <h1 className="text-xl font-bold text-[#1B5140]">Selamat Datang Kembali</h1>
            <p className="mt-1 text-sm text-[#52615B]">
              Masuk dengan akun Anda untuk melanjutkan pemesanan atau mengelola layanan hotel.
            </p>
          </div>

          {redirectTarget.startsWith('/reservasi') && (
            <div className="mb-5 rounded-xl border border-[#C4A46A]/45 bg-[#F2EEE4]/90 px-3.5 py-2.5 text-sm text-[#1B5140]">
              Silakan masuk terlebih dahulu untuk melanjutkan pemesanan kamar Anda.
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50/95 px-3.5 py-2.5 text-sm text-rose-800"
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
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                placeholder="Nama pengguna Anda"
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
              label="Kata Sandi"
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
                  placeholder="Kata sandi Anda"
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
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute inset-y-0 right-0 flex cursor-pointer items-center px-3 text-[#52615B]/75 transition hover:text-[#1B5140]"
                >
                  {showPassword ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                </button>
              </div>
            </FormField>

            <button
              type="submit"
              disabled={isSubmitting || isAuthLoading}
              className="btn-4space-primary mt-2 flex w-full rounded-lg px-4 py-2.5 text-sm"
            >
              {isSubmitting ? 'Memeriksa akun...' : 'Masuk'}
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#C4A46A]/25 pt-5 text-center">
            <p className="text-xs text-[#52615B]">
              Baru pertama kali menginap di 4SPACE?{' '}
              <Link
                href="/register"
                className="font-semibold text-[#1B5140] underline-offset-4 hover:underline"
              >
                Buat Akun Tamu
              </Link>
            </p>
            <Link
              href="/"
              className="text-xs font-medium text-[#52615B] underline-offset-4 transition hover:text-[#1B5140] hover:underline"
            >
              Kembali ke Beranda
            </Link>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-[#52615B]/80">
          4SPACE Hotel &amp; Homestay
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F2EEE4] text-sm text-[#52615B]">
          Menyiapkan halaman masuk...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
