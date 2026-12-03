'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import DataTable from '@/components/ui/DataTable';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
  getFieldError,
} from '@/components/ui/FormField';
import { guestsApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';

const EMPTY_FORM = {
  full_name: '',
  identity_number: '',
  phone: '',
  email: '',
  address: '',
};

export default function TamuPage() {
  const toast = useToast();

  const [guests, setGuests] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadGuests = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await guestsApi.list({
        search: search.trim() || undefined,
        page,
        limit,
      });
      setGuests(res.data || []);
      setPagination(res.meta || null);
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [search, page, limit, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadGuests();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadGuests]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (guest) => {
    setEditingItem(guest);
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

  const closeModal = () => {
    if (isSubmitting) return;
    setModalOpen(false);
  };

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (formError) setFormError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    const payload = {
      full_name: form.full_name.trim(),
      identity_number: form.identity_number.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      address: form.address.trim() || null,
    };

    setIsSubmitting(true);
    try {
      if (editingItem) {
        const res = await guestsApi.update(editingItem.id, payload);
        toast.success(res.message || 'Data tamu berhasil diperbarui.');
      } else {
        const res = await guestsApi.create(payload);
        toast.success(res.message || 'Tamu berhasil ditambahkan.');
      }
      setModalOpen(false);
      await loadGuests();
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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await guestsApi.remove(deleteTarget.id);
      toast.success(res.message || 'Tamu berhasil dihapus.');
      setDeleteTarget(null);
      await loadGuests();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      key: 'full_name',
      label: 'Nama Lengkap',
      render: (row) => (
        <div>
          <Link
            href={`/tamu/${row.id}`}
            className="font-semibold text-slate-800 transition hover:text-emerald-700"
          >
            {row.full_name}
          </Link>
          {row.address && (
            <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-slate-500">{row.address}</p>
          )}
        </div>
      ),
    },
    {
      key: 'identity_number',
      label: 'NIK / No. Identitas',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-slate-700">
          {row.identity_number}
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'No. Telepon',
      render: (row) => <span className="tabular-nums text-slate-700">{row.phone}</span>,
    },
    {
      key: 'email',
      label: 'Email',
      render: (row) => (
        <span className="text-slate-600">{row.email || '-'}</span>
      ),
    },
    {
      key: 'reservation_count',
      label: 'Total Reservasi',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium tabular-nums text-slate-700">
          {row.reservation_count ?? 0} kali
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const hasReservations = Number(row.reservation_count) > 0;
        return (
          <div className="flex items-center justify-end gap-2">
            <Link
              href={`/tamu/${row.id}`}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
            >
              Detail
            </Link>
            <button
              type="button"
              onClick={() => openEditModal(row)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Ubah
            </button>
            <button
              type="button"
              disabled={hasReservations}
              title={
                hasReservations
                  ? 'Tamu yang sudah memiliki data reservasi tidak dapat dihapus'
                  : 'Hapus data tamu'
              }
              onClick={() => setDeleteTarget(row)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                hasReservations
                  ? 'cursor-not-allowed border border-slate-200 bg-slate-100 text-slate-400'
                  : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
              }`}
            >
              Hapus
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Manajemen Data Tamu"
        subtitle="Catat profil tamu, nomor identitas unik, kontak, serta telusuri riwayat reservasi."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            + Tambah Tamu
          </button>
        }
      />

      {/* Search & Page Limit Bar */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama tamu, NIK/nomor identitas, atau nomor telepon..."
            className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
        <div className="w-full sm:w-44">
          <SelectInput
            name="page_limit"
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
          >
            <option value={10}>10 data / halaman</option>
            <option value={20}>20 data / halaman</option>
            <option value={50}>50 data / halaman</option>
          </SelectInput>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={guests}
        isLoading={isLoading}
        emptyMessage="Tidak ada data tamu yang cocok dengan pencarian."
        pagination={pagination}
        onPageChange={(nextPage) => setPage(nextPage)}
      />

      {/* Modal Form 2 Kolom Tambah / Ubah Tamu */}
      <Modal
        open={modalOpen}
        title={editingItem ? `Ubah Profil Tamu: ${editingItem.full_name}` : 'Tambah Tamu Baru'}
        subtitle="Pastikan nomor identitas (KTP/SIM/Paspor) unik dan akurat."
        onClose={closeModal}
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField
              label="Nama Lengkap"
              htmlFor="guest-full-name"
              required
              error={getFieldError(fieldErrors, 'full_name')}
            >
              <TextInput
                id="guest-full-name"
                name="full_name"
                maxLength={120}
                placeholder="Nama sesuai kartu identitas"
                value={form.full_name}
                onChange={(e) => handleFieldChange('full_name', e.target.value)}
                error={getFieldError(fieldErrors, 'full_name')}
              />
            </FormField>

            <FormField
              label="Nomor Identitas (KTP/SIM/Paspor)"
              htmlFor="guest-identity"
              required
              error={getFieldError(fieldErrors, 'identity_number')}
            >
              <TextInput
                id="guest-identity"
                name="identity_number"
                maxLength={50}
                placeholder="Contoh: 3273010101900001"
                value={form.identity_number}
                onChange={(e) => handleFieldChange('identity_number', e.target.value)}
                error={getFieldError(fieldErrors, 'identity_number')}
                className="font-mono"
              />
            </FormField>

            <FormField
              label="Nomor Telepon"
              htmlFor="guest-phone"
              required
              error={getFieldError(fieldErrors, 'phone')}
            >
              <TextInput
                id="guest-phone"
                name="phone"
                maxLength={25}
                placeholder="Contoh: 081234567890"
                value={form.phone}
                onChange={(e) => handleFieldChange('phone', e.target.value)}
                error={getFieldError(fieldErrors, 'phone')}
                className="tabular-nums"
              />
            </FormField>

            <FormField
              label="Email"
              htmlFor="guest-email"
              error={getFieldError(fieldErrors, 'email')}
            >
              <TextInput
                id="guest-email"
                name="email"
                type="email"
                maxLength={120}
                placeholder="Opsional (nama@email.com)"
                value={form.email}
                onChange={(e) => handleFieldChange('email', e.target.value)}
                error={getFieldError(fieldErrors, 'email')}
              />
            </FormField>

            <FormField
              label="Alamat Domisili"
              htmlFor="guest-address"
              error={getFieldError(fieldErrors, 'address')}
              className="sm:col-span-2"
            >
              <TextareaInput
                id="guest-address"
                name="address"
                rows={3}
                placeholder="Alamat lengkap tamu (opsional)"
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
              onClick={closeModal}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {isSubmitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Tamu'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Dialog Konfirmasi Hapus Tamu */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Data Tamu "${deleteTarget?.full_name}"?`}
        description="Data tamu yang belum memiliki reservasi akan dihapus permanen dari sistem."
        variant="danger"
        confirmLabel="Ya, Hapus Tamu"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
