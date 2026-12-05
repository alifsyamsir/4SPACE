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
        <span className="font-mono text-xs font-semibold uppercase text-[#1B5140]">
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
              className="rounded-md bg-[#E9E3D3]/80 px-2 py-0.5 font-mono text-xs font-medium text-[#1C2622]"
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
        <span className="whitespace-nowrap text-[#52615B]">
          {formatDateRangeID(row.check_in_date, row.check_out_date)}
        </span>
      ),
    },
    {
      key: 'guest_count',
      label: 'Tamu',
      align: 'right',
      render: (row) => <span className="tabular-nums text-[#52615B]">{row.guest_count} org</span>,
    },
    {
      key: 'total_amount',
      label: 'Total Biaya',
      align: 'right',
      render: (row) => (
        <CurrencyText amount={row.total_amount} className="font-semibold text-[#1C2622]" />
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
              ? 'font-semibold text-rose-700'
              : 'font-medium text-[#1B5140]'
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
        <div className="h-10 w-64 animate-pulse rounded-lg bg-[#E9E3D3]" />
        <div className="h-44 animate-pulse rounded-xl border border-[#C4A46A]/25 bg-[#FCFBF8]" />
        <div className="h-64 animate-pulse rounded-xl border border-[#C4A46A]/25 bg-[#FCFBF8]" />
      </div>
    );
  }

  if (errorMsg || !guest) {
    return (
      <div className="rounded-xl border border-rose-300/60 bg-rose-50/90 p-6 text-center">
        <p className="text-sm font-medium text-rose-900">
          {errorMsg || 'Data tamu tidak ditemukan.'}
        </p>
        <Link
          href="/tamu"
          className="btn-4space-secondary mt-4 rounded-lg px-4 py-2 text-sm"
        >
          Kembali ke Daftar Tamu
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
        subtitle={`Profil tamu · Terdaftar sejak ${formatDateTimeID(guest.created_at)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/tamu"
              className="btn-4space-secondary rounded-lg px-4 py-2 text-sm"
            >
              &larr; Kembali
            </Link>
            <button
              type="button"
              onClick={openEditModal}
              className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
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
              className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                canDelete
                  ? 'btn-4space-danger-outline'
                  : 'cursor-not-allowed border border-[#C4A46A]/20 bg-[#E9E3D3]/70 text-[#52615B]/60'
              }`}
            >
              Hapus Tamu
            </button>
          </div>
        }
      />

      {/* Kartu Profil Tamu */}
      <div className="surface-4space mb-6 p-6">
        <h2 className="mb-4 text-xs font-semibold uppercase tracking-[0.12em] text-[#1B5140]">
          Informasi Identitas &amp; Kontak
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-[#52615B]">Nomor Identitas (KTP/SIM/Paspor)</p>
            <p className="mt-1 font-mono text-sm font-semibold text-[#1C2622]">
              {guest.identity_number}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52615B]">Nomor Telepon</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-[#1C2622]">
              {guest.phone}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#52615B]">Email</p>
            <p className="mt-1 text-sm text-[#1C2622]">{guest.email || '-'}</p>
          </div>
          <div>
            <p className="text-xs text-[#52615B]">Total Menginap / Reservasi</p>
            <p className="mt-1 text-sm font-semibold tabular-nums text-[#1B5140]">
              {reservations.length} reservasi
            </p>
          </div>
          <div className="border-t border-[#C4A46A]/20 pt-3 sm:col-span-2 lg:col-span-4">
            <p className="text-xs text-[#52615B]">Alamat Domisili</p>
            <p className="mt-1 text-sm text-[#1C2622]">{guest.address || '-'}</p>
          </div>
        </div>
      </div>

      {/* Tabel Riwayat Reservasi Tamu */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-[#1B5140]">
          Riwayat Reservasi ({reservations.length})
        </h2>
        <DataTable
          tableLabel="Riwayat reservasi tamu"
          columns={historyColumns}
          data={reservations}
          emptyMessage="Tamu ini belum memiliki catatan kunjungan."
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
            className="mb-4 rounded-lg border border-rose-300/60 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-900"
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

          <div className="mt-6 flex justify-end gap-2.5 border-t border-[#C4A46A]/20 pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => setModalOpen(false)}
              className="btn-4space-secondary px-4 py-2 text-sm disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-4space-primary px-4 py-2 text-sm disabled:opacity-60"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={deleteDialogOpen}
        title={`Hapus Data Tamu "${guest.full_name}"?`}
        description="Profil tamu akan dihapus permanen."
        variant="danger"
        confirmLabel="Ya, Hapus Tamu"
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteDialogOpen(false)}
      />
    </div>
  );
}
