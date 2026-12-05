'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import { extractFormErrors } from '@/lib/api/client';
import BrandLogo from '@/components/ui/BrandLogo';
import {
  FormField,
  TextareaInput,
  TextInput,
  getFieldError,
  inputClassName,
} from '@/components/ui/FormField';
import { IconEye, IconEyeOff } from '@/components/icons';

export default function RegisterTamuPage() {
  const { user, isLoading: isAuthLoading, register } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [form, setForm] = useState({
    full_name: '',
    username: '',
    identity_number: '',
    phone: '',
    email: '',
    address: '',
    password: '',
    confirm_password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isAuthLoading && user) {
      router.replace(user.role === 'tamu' ? '/portal-tamu' : '/dashboard');
    }
  }, [isAuthLoading, user, router]);

  const setField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const errs = {};
    if (!form.full_name.trim()) errs.full_name = 'Nama lengkap wajib diisi.';
    if (!form.username.trim()) errs.username = 'Username wajib diisi.';
    if (!form.identity_number.trim()) errs.identity_number = 'Nomor KTP atau paspor wajib diisi.';
    if (!form.phone.trim()) errs.phone = 'Nomor telepon atau WhatsApp wajib diisi.';
    if (!form.password) errs.password = 'Kata sandi wajib diisi.';
    else if (form.password.length < 8) errs.password = 'Kata sandi minimal 8 karakter.';
    if (form.password !== form.confirm_password) {
      errs.confirm_password = 'Konfirmasi kata sandi tidak cocok.';
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const res = await register({
        full_name: form.full_name.trim(),
        username: form.username.trim(),
        identity_number: form.identity_number.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        password: form.password,
      });
      toast.success(res.message || 'Akun tamu berhasil dibuat.');
      router.replace('/portal-tamu');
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
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#F2EEE4] px-4 py-10 text-[#1C2622]">
      <Image
        src="/lp_tentang.png"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-right lg:object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#F2EEE4]/82 via-[#F2EEE4]/90 to-[#F2EEE4]/95 backdrop-blur-[2px]"
      />

      <div className="relative z-10 w-full max-w-xl animate-hotel-fade-up">
        <div className="mb-6 flex flex-col items-center text-center">
          <BrandLogo size="md" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-[#1B5140]">
            Buat Akun Tamu
          </h1>
          <p className="mt-1 text-sm text-[#52615B]">
            Lengkapi data diri Anda untuk memesan kamar dan memantau rencana menginap di 4SPACE.
          </p>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-[#C4A46A]/35 bg-[#F8F5EE]/96 p-6 shadow-[0_24px_56px_-24px_rgba(27,81,64,0.28)] backdrop-blur-sm sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#C4A46A]/70 to-transparent"
          />

          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-rose-200 bg-rose-50/95 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Nama Lengkap"
                htmlFor="full_name"
                required
                error={getFieldError(fieldErrors, 'full_name')}
              >
                <TextInput
                  id="full_name"
                  placeholder="Sesuai kartu identitas"
                  value={form.full_name}
                  onChange={(e) => setField('full_name', e.target.value)}
                  error={Boolean(getFieldError(fieldErrors, 'full_name'))}
                />
              </FormField>

              <FormField
                label="Username"
                htmlFor="username"
                required
                error={getFieldError(fieldErrors, 'username')}
              >
                <TextInput
                  id="username"
                  placeholder="Contoh: budi_santoso"
                  value={form.username}
                  onChange={(e) => setField('username', e.target.value)}
                  error={Boolean(getFieldError(fieldErrors, 'username'))}
                />
              </FormField>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Nomor KTP / Paspor"
                htmlFor="identity_number"
                required
                error={getFieldError(fieldErrors, 'identity_number')}
              >
                <TextInput
                  id="identity_number"
                  placeholder="Masukkan nomor KTP atau paspor"
                  value={form.identity_number}
                  onChange={(e) => setField('identity_number', e.target.value)}
                  error={Boolean(getFieldError(fieldErrors, 'identity_number'))}
                />
              </FormField>

              <FormField
                label="Nomor Telepon / WhatsApp"
                htmlFor="phone"
                required
                error={getFieldError(fieldErrors, 'phone')}
              >
                <TextInput
                  id="phone"
                  placeholder="Contoh: 081234567890"
                  value={form.phone}
                  onChange={(e) => setField('phone', e.target.value)}
                  error={Boolean(getFieldError(fieldErrors, 'phone'))}
                />
              </FormField>
            </div>

            <FormField
              label="Email (Opsional)"
              htmlFor="email"
              error={getFieldError(fieldErrors, 'email')}
            >
              <TextInput
                id="email"
                type="email"
                placeholder="nama@email.com"
                value={form.email}
                onChange={(e) => setField('email', e.target.value)}
                error={Boolean(getFieldError(fieldErrors, 'email'))}
              />
            </FormField>

            <FormField
              label="Alamat (Opsional)"
              htmlFor="address"
              error={getFieldError(fieldErrors, 'address')}
            >
              <TextareaInput
                id="address"
                rows={2}
                placeholder="Alamat tempat tinggal saat ini"
                value={form.address}
                onChange={(e) => setField('address', e.target.value)}
                error={Boolean(getFieldError(fieldErrors, 'address'))}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Kata Sandi"
                htmlFor="password"
                required
                hint="Minimal 8 karakter"
                error={getFieldError(fieldErrors, 'password')}
              >
                <div className="relative">
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Minimal 8 karakter"
                    value={form.password}
                    onChange={(e) => setField('password', e.target.value)}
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

              <FormField
                label="Konfirmasi Kata Sandi"
                htmlFor="confirm_password"
                required
                error={getFieldError(fieldErrors, 'confirm_password')}
              >
                <input
                  id="confirm_password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Ulangi kata sandi"
                  value={form.confirm_password}
                  onChange={(e) => setField('confirm_password', e.target.value)}
                  className={inputClassName(Boolean(getFieldError(fieldErrors, 'confirm_password')))}
                />
              </FormField>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isAuthLoading}
              className="btn-4space-primary mt-2 flex w-full rounded-lg px-4 py-2.5 text-sm"
            >
              {isSubmitting ? 'Menyimpan akun...' : 'Daftar Sekarang'}
            </button>
          </form>

          <div className="mt-6 flex flex-col items-center gap-2 border-t border-[#C4A46A]/20 pt-5 text-center text-sm">
            <p className="text-xs text-[#52615B]">
              Sudah memiliki akun?{' '}
              <Link href="/login" className="font-semibold text-[#1B5140] underline-offset-4 hover:underline">
                Masuk di sini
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
      </div>
    </div>
  );
}
