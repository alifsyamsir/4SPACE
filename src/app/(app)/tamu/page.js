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
            className="font-semibold text-[#1C2622] transition hover:text-[#1B5140]"
          >
            {row.full_name}
          </Link>
          {row.address && (
            <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-[#52615B]">{row.address}</p>
          )}
        </div>
      ),
    },
    {
      key: 'identity_number',
      label: 'NIK / No. Identitas',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-[#1C2622]">
          {row.identity_number}
        </span>
      ),
    },
    {
      key: 'phone',
      label: 'No. Telepon',
      render: (row) => <span className="tabular-nums text-[#52615B]">{row.phone}</span>,
    },
    {
      key: 'email',
      label: 'Email',
      render: (row) => (
        <span className="text-[#52615B]">{row.email || '-'}</span>
      ),
    },
    {
      key: 'reservation_count',
      label: 'Total Reservasi',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center rounded-full bg-[#E9E3D3]/80 px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#1C2622]">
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
              className="btn-4space-soft rounded-lg px-3 py-1.5 text-xs"
            >
              Detail
            </Link>
            <button
              type="button"
              onClick={() => openEditModal(row)}
              className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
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
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                hasReservations
                  ? 'cursor-not-allowed border border-[#C4A46A]/20 bg-[#E9E3D3]/70 text-[#52615B]/60'
                  : 'btn-4space-danger-outline'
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
        title="Tamu"
        subtitle="Kelola profil tamu, informasi kontak, serta riwayat kunjungan di 4SPACE."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
          >
            Tambah Tamu
          </button>
        }
      />

      {/* Search & Page Limit Bar */}
      <div className="surface-4space mb-5 flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari nama tamu, nomor identitas, atau nomor telepon..."
            className="block w-full rounded-xl border border-[#C4A46A]/45 bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1C2622] placeholder:text-[#52615B]/60 focus:border-[#1B5140] focus:outline-none focus:ring-2 focus:ring-[#1B5140]/18"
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
            <option value={10}>10 tamu / halaman</option>
            <option value={20}>20 tamu / halaman</option>
            <option value={50}>50 tamu / halaman</option>
          </SelectInput>
        </div>
      </div>

      <DataTable
        tableLabel="Daftar tamu hotel"
        columns={columns}
        data={guests}
        isLoading={isLoading}
        emptyMessage="Belum ada profil tamu yang sesuai dengan pencarian Anda."
        pagination={pagination}
        onPageChange={(nextPage) => setPage(nextPage)}
      />

      {/* Modal Form 2 Kolom Tambah / Ubah Tamu */}
      <Modal
        open={modalOpen}
        title={editingItem ? `Ubah Profil Tamu: ${editingItem.full_name}` : 'Tambah Tamu Baru'}
        subtitle="Masukkan identitas dan kontak tamu sesuai dokumen resmi (KTP, SIM, atau Paspor)."
        onClose={closeModal}
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-lg border border-rose-300/60 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-900"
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

          <div className="mt-6 flex justify-end gap-2.5 border-t border-[#C4A46A]/20 pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={closeModal}
              className="btn-4space-secondary px-4 py-2 text-sm disabled:opacity-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-4space-primary px-4 py-2 text-sm disabled:opacity-60"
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
        description="Profil tamu yang belum memiliki catatan reservasi akan dihapus permanen."
        variant="danger"
        confirmLabel="Ya, Hapus Tamu"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
