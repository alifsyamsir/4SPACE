'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import { extractFormErrors } from '@/lib/api/client';
import {
  FormField,
  TextareaInput,
  TextInput,
  getFieldError,
  inputClassName,
} from '@/components/ui/FormField';
import { IconBuilding, IconEye, IconEyeOff } from '@/components/icons';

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
    if (!form.identity_number.trim()) errs.identity_number = 'Nomor identitas (KTP/Paspor) wajib diisi.';
    if (!form.phone.trim()) errs.phone = 'Nomor telepon / WhatsApp wajib diisi.';
    if (!form.password) errs.password = 'Password wajib diisi.';
    else if (form.password.length < 8) errs.password = 'Password minimal 8 karakter.';
    if (form.password !== form.confirm_password) {
      errs.confirm_password = 'Konfirmasi password tidak cocok.';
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
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F7F6F2] px-4 py-10">
      <div className="w-full max-w-xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-emerald-400 shadow-sm">
            <IconBuilding className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            Daftar Akun Tamu 4SPACE
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Buat akun untuk membooking kamar, melakukan pembayaran, dan konfirmasi check-in/out.
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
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
                  placeholder="Contoh: Budi Santoso"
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
                label="Nomor Identitas (KTP / Paspor)"
                htmlFor="identity_number"
                required
                error={getFieldError(fieldErrors, 'identity_number')}
              >
                <TextInput
                  id="identity_number"
                  placeholder="Masukkan nomor identitas"
                  value={form.identity_number}
                  onChange={(e) => setField('identity_number', e.target.value)}
                  error={Boolean(getFieldError(fieldErrors, 'identity_number'))}
                />
              </FormField>

              <FormField
                label="Nomor HP / WhatsApp"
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
                placeholder="Alamat tempat tinggal"
                value={form.address}
                onChange={(e) => setField('address', e.target.value)}
                error={Boolean(getFieldError(fieldErrors, 'address'))}
              />
            </FormField>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Password"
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
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                  </button>
                </div>
              </FormField>

              <FormField
                label="Konfirmasi Password"
                htmlFor="confirm_password"
                required
                error={getFieldError(fieldErrors, 'confirm_password')}
              >
                <input
                  id="confirm_password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Ulangi password"
                  value={form.confirm_password}
                  onChange={(e) => setField('confirm_password', e.target.value)}
                  className={inputClassName(Boolean(getFieldError(fieldErrors, 'confirm_password')))}
                />
              </FormField>
            </div>

            <button
              type="submit"
              disabled={isSubmitting || isAuthLoading}
              className="mt-2 flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Mendaftarkan Akun...' : 'Buat Akun Tamu'}
            </button>
          </form>

          <div className="mt-6 flex flex-col gap-2 border-t border-slate-100 pt-5 text-center text-sm">
            <p className="text-xs text-slate-500">
              Sudah memiliki akun?{' '}
              <Link href="/login" className="font-semibold text-emerald-700 hover:underline">
                Masuk di sini
              </Link>
            </p>
            <Link
              href="/"
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              &larr; Kembali ke Informasi Hotel (Mode Guest)
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
