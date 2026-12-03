'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import DataTable from '@/components/ui/DataTable';
import CurrencyText from '@/components/ui/CurrencyText';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
  getFieldError,
} from '@/components/ui/FormField';
import { roomTypesApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';

const EMPTY_FORM = {
  name: '',
  capacity: '2',
  price_per_night: '',
  description: '',
};

export default function TipeKamarPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [roomTypes, setRoomTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [minCapacityFilter, setMinCapacityFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [reloadKey, setReloadKey] = useState(0);

  const loadRoomTypes = useCallback(() => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    let active = true;
    roomTypesApi
      .list()
      .then((res) => {
        if (active) setRoomTypes(res.data || []);
      })
      .catch((err) => {
        if (active) toast.error(extractFormErrors(err).message);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [toast, reloadKey]);

  const filteredRoomTypes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minCap = minCapacityFilter ? Number(minCapacityFilter) : 0;
    return roomTypes.filter((rt) => {
      const matchesQuery =
        !q ||
        rt.name?.toLowerCase().includes(q) ||
        rt.description?.toLowerCase().includes(q);
      const matchesCapacity = !minCap || Number(rt.capacity) >= minCap;
      return matchesQuery && matchesCapacity;
    });
  }, [roomTypes, search, minCapacityFilter]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setForm({
      name: item.name || '',
      capacity: String(item.capacity ?? ''),
      price_per_night: String(item.price_per_night ?? ''),
      description: item.description || '',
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
      name: form.name.trim(),
      capacity: form.capacity === '' ? '' : Number(form.capacity),
      price_per_night: form.price_per_night === '' ? '' : Number(form.price_per_night),
      description: form.description.trim() || null,
    };

    setIsSubmitting(true);
    try {
      if (editingItem) {
        const res = await roomTypesApi.update(editingItem.id, payload);
        toast.success(res.message || 'Tipe kamar berhasil diperbarui.');
      } else {
        const res = await roomTypesApi.create(payload);
        toast.success(res.message || 'Tipe kamar berhasil ditambahkan.');
      }
      setModalOpen(false);
      await loadRoomTypes();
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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await roomTypesApi.remove(deleteTarget.id);
      toast.success(res.message || 'Tipe kamar berhasil dihapus.');
      setDeleteTarget(null);
      await loadRoomTypes();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Nama Tipe Kamar',
      render: (row) => (
        <div>
          <p className="font-semibold text-slate-800">{row.name}</p>
          <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-slate-500">
            {row.description || 'Tidak ada deskripsi fasilitas.'}
          </p>
        </div>
      ),
    },
    {
      key: 'capacity',
      label: 'Kapasitas',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums font-medium text-slate-700">
          {row.capacity} tamu
        </span>
      ),
    },
    {
      key: 'price_per_night',
      label: 'Tarif / Malam',
      align: 'right',
      render: (row) => (
        <CurrencyText amount={row.price_per_night} className="font-semibold text-slate-800" />
      ),
    },
    {
      key: 'room_count',
      label: 'Jumlah Kamar',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium tabular-nums text-slate-700">
          {row.room_count} unit
        </span>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            label: 'Aksi',
            align: 'right',
            render: (row) => {
              const hasRooms = Number(row.room_count) > 0;
              return (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(row)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    disabled={hasRooms}
                    title={
                      hasRooms
                        ? `Tidak dapat dihapus karena masih memiliki ${row.room_count} kamar terkait`
                        : 'Hapus tipe kamar'
                    }
                    onClick={() => setDeleteTarget(row)}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                      hasRooms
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
        ]
      : []),
  ];

  return (
    <div>
      <PageHeader
        title="Manajemen Tipe Kamar"
        subtitle="Kelola kategori kamar, kapasitas maksimal tamu, dan tarif standar per malam."
        actions={
          isAdmin ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
            >
              + Tambah Tipe Kamar
            </button>
          ) : (
            <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
              Mode Lihat (Read-only)
            </span>
          )
        }
      />

      {/* Filter & Pencarian */}
      <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div className="flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama tipe kamar atau deskripsi fasilitas..."
            className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />
        </div>
        <div className="w-full sm:w-56">
          <SelectInput
            name="capacity_filter"
            value={minCapacityFilter}
            onChange={(e) => setMinCapacityFilter(e.target.value)}
          >
            <option value="">Semua Kapasitas</option>
            <option value="2">Minimal 2 Tamu</option>
            <option value="3">Minimal 3 Tamu</option>
            <option value="4">Minimal 4 Tamu</option>
          </SelectInput>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={filteredRoomTypes}
        isLoading={isLoading}
        emptyMessage="Tidak ada tipe kamar yang sesuai dengan filter pencarian."
      />

      {/* Modal Form 2 Kolom (Admin Only) */}
      <Modal
        open={modalOpen}
        title={editingItem ? `Ubah Tipe Kamar: ${editingItem.name}` : 'Tambah Tipe Kamar Baru'}
        subtitle={
          editingItem
            ? 'Perubahan tarif hanya berlaku untuk reservasi baru (tidak mengubah snapshot harga reservasi lama).'
            : 'Lengkapi detail kategori kamar beserta kapasitas dan tarif per malam.'
        }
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
              label="Nama Tipe Kamar"
              htmlFor="rt-name"
              required
              error={getFieldError(fieldErrors, 'name')}
              className="sm:col-span-2"
            >
              <TextInput
                id="rt-name"
                name="name"
                maxLength={80}
                placeholder="Contoh: Deluxe, Family Suite"
                value={form.name}
                onChange={(e) => handleFieldChange('name', e.target.value)}
                error={getFieldError(fieldErrors, 'name')}
              />
            </FormField>

            <FormField
              label="Kapasitas Maksimal (Tamu)"
              htmlFor="rt-capacity"
              required
              error={getFieldError(fieldErrors, 'capacity')}
            >
              <TextInput
                id="rt-capacity"
                name="capacity"
                type="number"
                min="1"
                step="1"
                placeholder="Contoh: 2"
                value={form.capacity}
                onChange={(e) => handleFieldChange('capacity', e.target.value)}
                error={getFieldError(fieldErrors, 'capacity')}
                className="tabular-nums text-right"
              />
            </FormField>

            <FormField
              label="Harga per Malam (Rp)"
              htmlFor="rt-price"
              required
              error={getFieldError(fieldErrors, 'price_per_night')}
            >
              <TextInput
                id="rt-price"
                name="price_per_night"
                type="number"
                min="1"
                step="1000"
                placeholder="Contoh: 450000"
                value={form.price_per_night}
                onChange={(e) => handleFieldChange('price_per_night', e.target.value)}
                error={getFieldError(fieldErrors, 'price_per_night')}
                className="tabular-nums text-right"
              />
            </FormField>

            <FormField
              label="Deskripsi & Fasilitas"
              htmlFor="rt-description"
              error={getFieldError(fieldErrors, 'description')}
              className="sm:col-span-2"
            >
              <TextareaInput
                id="rt-description"
                name="description"
                rows={3}
                placeholder="Keterangan singkat ukuran ranjang, AC, TV, air panas, atau fasilitas kamar..."
                value={form.description}
                onChange={(e) => handleFieldChange('description', e.target.value)}
                error={getFieldError(fieldErrors, 'description')}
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
              {isSubmitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Tipe Kamar'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Dialog Konfirmasi Hapus */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Tipe Kamar "${deleteTarget?.name}"?`}
        description="Tindakan ini tidak dapat dibatalkan. Tipe kamar akan dihapus permanen dari sistem."
        variant="danger"
        confirmLabel="Ya, Hapus Tipe Kamar"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
