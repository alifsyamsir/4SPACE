'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import CurrencyText from '@/components/ui/CurrencyText';
import DataTable from '@/components/ui/DataTable';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FormField, TextareaInput, TextInput, getFieldError } from '@/components/ui/FormField';
import { guestsApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import { formatDateRangeID, formatDateTimeID } from '@/lib/format';

export default function GuestDetailPage() {
  const params = useParams();
  const router = useRouter();
  const toast = useToast();
  const guestId = params?.id;

  const [guest, setGuest] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    full_name: '',
    identity_number: '',
    phone: '',
    email: '',
    address: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!guestId) return;
    let active = true;
    guestsApi
      .get(guestId)
      .then((res) => {
        if (active) {
          setGuest(res.data);
          setErrorMsg('');
        }
      })
      .catch((err) => {
        if (active) setErrorMsg(extractFormErrors(err).message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [guestId]);

  const openEditModal = () => {
    if (!guest) return;
    setForm({
      full_name: guest.full_name || '',
      identity_number: guest.identity_number || '',
      phone: guest.phone || '',
      email: guest.email || '',
      address: guest.address || '',
    });
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    if (formError) setFormError('');
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const res = await guestsApi.update(guestId, {
        full_name: form.full_name.trim(),
        identity_number: form.identity_number.trim(),
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        address: form.address.trim() || null,
      });
      toast.success(res.message || 'Data tamu berhasil diperbarui.');
      setModalOpen(false);
      setGuest(res.data);
    } catch (err) {
      const parsed = extractFormErrors(err);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setFieldErrors(parsed.fieldErrors);
      } else if (parsed.status === 409 && parsed.message.toLowerCase().includes('identitas')) {
        setFieldErrors({ identity_number: parsed.message });
      } else {
        setFormError(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await guestsApi.remove(guestId);
      toast.success(res.message || 'Tamu berhasil dihapus.');
      router.replace('/tamu');
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  const historyColumns = [
    {
      key: 'reservation_code',
      label: 'Kode Booking',
      render: (row) => (
        <span className="font-mono text-xs font-semibold uppercase text-slate-800">
          {row.reservation_code}
        </span>
      ),
    },
    {
      key: 'room_numbers',
      label: 'Kamar',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(row.room_numbers || []).map((num) => (
            <span
              key={num}
              className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700"
            >
              {num}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'dates',
      label: 'Tanggal Menginap',
      render: (row) => (
        <span className="whitespace-nowrap text-slate-600">
          {formatDateRangeID(row.check_in_date, row.check_out_date)}
        </span>
      ),
    },
    {
      key: 'guest_count',
      label: 'Tamu',
      align: 'right',
      render: (row) => <span className="tabular-nums text-slate-700">{row.guest_count} org</span>,
    },
    {
      key: 'total_amount',
      label: 'Total Biaya',
      align: 'right',
      render: (row) => (
        <CurrencyText amount={row.total_amount} className="font-semibold text-slate-800" />
      ),
    },
    {
      key: 'remaining_balance',
      label: 'Sisa Tagihan',
      align: 'right',
      render: (row) => (
        <CurrencyText
          amount={row.remaining_balance}
          className={
            Number(row.remaining_balance) > 0
              ? 'font-semibold text-rose-600'
              : 'font-medium text-emerald-700'
          }
        />
      ),
    },
    {
      key: 'payment_status',
      label: 'Status Bayar',
      render: (row) => <StatusBadge type="payment" value={row.payment_status} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge type="reservation" value={row.status} />,
    },
  ];

  if (isLoading) {
    return (
      <div className="space-y-4">
        <div className="h-10 w-64 animate-pulse rounded-lg bg-slate-200" />
        <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (errorMsg || !guest) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center">
        <p className="text-sm font-medium text-rose-700">
          {errorMsg || 'Data tamu tidak ditemukan.'}
        </p>
        <Link
          href="/tamu"
          className="mt-4 inline-flex rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Kembali ke Data Tamu
        </Link>
      </div>
    );
  }

  const reservations = guest.reservations || [];
  const canDelete = reservations.length === 0;

  return (
    <div>
      <PageHeader
        title={guest.full_name}
        subtitle={`Profil tamu & riwayat reservasi · Terdaftar ${formatDateTimeID(guest.created_at)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/tamu"
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              &larr; Kembali
            </Link>
            <button
              type="button"
              onClick={openEditModal}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
            >
              Ubah Profil
            </button>
            <button
              type="button"
              disabled={!canDelete}
              title={
                canDelete
                  ? 'Hapus profil tamu'
                  : 'Tamu yang memiliki riwayat reservasi tidak dapat dihapus'
              }
              onClick={() => setDeleteDialogOpen(true)}
              className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                canDelete
                  ? 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                  : 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
              }`}
            >
              Hapus Tamu
            </button>
          </div>
        }
      />

      {/* Kartu Profil Tamu */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">
          Informasi Identitas &amp; Kontak
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Nomor Identitas (KTP/SIM/Paspor)</p>
            <p className="mt-1 font-mono text-sm font-semibold text-slate-800">
              {guest.identity_number}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Nomor Telepon</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-slate-800">
              {guest.phone}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Email</p>
            <p className="mt-1 text-sm text-slate-800">{guest.email || '-'}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Total Menginap / Reservasi</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-indigo-700">
              {reservations.length} reservasi
            </p>
          </div>
          <div className="sm:col-span-2 lg:col-span-4 border-t border-slate-100 pt-3">
            <p className="text-xs text-slate-500">Alamat Domisili</p>
            <p className="mt-1 text-sm text-slate-700">{guest.address || '-'}</p>
          </div>
        </div>
      </div>

      {/* Tabel Riwayat Reservasi Tamu */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-800">
          Riwayat Reservasi ({reservations.length})
        </h2>
        <DataTable
          columns={historyColumns}
          data={reservations}
          emptyMessage="Tamu ini belum memiliki riwayat reservasi."
        />
      </section>

      {/* Modal Edit Profil 2 Kolom */}
      <Modal
        open={modalOpen}
        title={`Ubah Profil Tamu: ${guest.full_name}`}
        onClose={() => !isSubmitting && setModalOpen(false)}
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleUpdate} noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Nama Lengkap"
              htmlFor="detail-full-name"
              required
              error={getFieldError(fieldErrors, 'full_name')}
            >
              <TextInput
                id="detail-full-name"
                name="full_name"
                maxLength={120}
                value={form.full_name}
                onChange={(e) => handleFieldChange('full_name', e.target.value)}
                error={getFieldError(fieldErrors, 'full_name')}
              />
            </FormField>

            <FormField
              label="Nomor Identitas"
              htmlFor="detail-identity"
              required
              error={getFieldError(fieldErrors, 'identity_number')}
            >
              <TextInput
                id="detail-identity"
                name="identity_number"
                maxLength={50}
                value={form.identity_number}
                onChange={(e) => handleFieldChange('identity_number', e.target.value)}
                error={getFieldError(fieldErrors, 'identity_number')}
                className="font-mono"
              />
            </FormField>

            <FormField
              label="Nomor Telepon"
              htmlFor="detail-phone"
              required
              error={getFieldError(fieldErrors, 'phone')}
            >
              <TextInput
                id="detail-phone"
                name="phone"
                maxLength={25}
                value={form.phone}
                onChange={(e) => handleFieldChange('phone', e.target.value)}
                error={getFieldError(fieldErrors, 'phone')}
                className="tabular-nums"
              />
            </FormField>

            <FormField
              label="Email"
              htmlFor="detail-email"
              error={getFieldError(fieldErrors, 'email')}
            >
              <TextInput
                id="detail-email"
                name="email"
                type="email"
                maxLength={120}
                value={form.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                error={getFieldError(fieldErrors, 'email')}
              />
            </FormField>

            <FormField
              label="Alamat Domisili"
              htmlFor="detail-address"
              error={getFieldError(fieldErrors, 'address')}
              className="sm:col-span-2"
            >
              <TextareaInput
                id="detail-address"
                name="address"
                rows={3}
                value={form.address}
                onChange={(e) => handleFieldChange('address', e.target.value)}
                error={getFieldError(fieldErrors, 'address')}
              />
            </FormField>
          </div>

          <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteDialogOpen}
        title={`Hapus Data Tamu "${guest.full_name}"?`}
        description="Profil tamu akan dihapus permanen dari sistem."
        variant="danger"
        confirmLabel="Ya, Hapus Tamu"
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
