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
          <p className="font-semibold text-[#1B5140]">{row.name}</p>
          <p className="mt-0.5 line-clamp-2 max-w-md text-xs text-[#52615B]">
            {row.description || 'Belum ada keterangan fasilitas.'}
          </p>
        </div>
      ),
    },
    {
      key: 'capacity',
      label: 'Kapasitas',
      align: 'right',
      render: (row) => (
        <span className="tabular-nums font-medium text-[#1C2622]">
          {row.capacity} tamu
        </span>
      ),
    },
    {
      key: 'price_per_night',
      label: 'Tarif / Malam',
      align: 'right',
      render: (row) => (
        <CurrencyText amount={row.price_per_night} className="font-semibold text-[#1B5140]" />
      ),
    },
    {
      key: 'room_count',
      label: 'Jumlah Kamar',
      align: 'right',
      render: (row) => (
        <span className="inline-flex items-center rounded-full bg-[#F2EEE4] px-2.5 py-0.5 text-xs font-medium tabular-nums text-[#1B5140]">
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
                    className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    disabled={hasRooms}
                    title={
                      hasRooms
                        ? `Tidak dapat dihapus karena masih memiliki ${row.room_count} kamar terdaftar`
                        : 'Hapus tipe kamar'
                    }
                    onClick={() => setDeleteTarget(row)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      hasRooms
                        ? 'cursor-not-allowed border border-[#C4A46A]/25 bg-[#F2EEE4] text-[#52615B]/55'
                        : 'btn-4space-danger-outline'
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
        title="Tipe Kamar"
        subtitle="Atur kategori kamar, kapasitas tamu, fasilitas, dan tarif per malam."
        actions={
          isAdmin ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
            >
              Tambah Tipe Kamar
            </button>
          ) : (
            <span className="inline-flex items-center rounded-full bg-[#F2EEE4] px-3 py-1 text-xs font-medium text-[#52615B]">
              Mode Tinjau
            </span>
          )
        }
      />

      {/* Filter & Pencarian */}
      <div className="surface-4space mb-5 flex flex-col gap-3 rounded-xl p-4 sm:flex-row sm:items-center">
        <div className="flex-1">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama tipe kamar atau fasilitas..."
            className="block w-full rounded-xl border border-[#C4A46A]/45 bg-white px-3.5 py-2 text-sm text-[#1C2622] placeholder:text-[#52615B]/55 focus:border-[#1B5140] focus:outline-none focus:ring-2 focus:ring-[#1B5140]/18"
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
        tableLabel="Daftar tipe dan tarif kamar"
        emptyMessage="Tidak ada tipe kamar yang sesuai dengan pencarian Anda."
      />

      {/* Modal Form 2 Kolom (Admin Only) */}
      <Modal
        open={modalOpen}
        title={editingItem ? `Ubah Tipe Kamar: ${editingItem.name}` : 'Tambah Tipe Kamar Baru'}
        subtitle={
          editingItem
            ? 'Perubahan tarif hanya berlaku untuk pemesanan baru dan tidak memengaruhi reservasi sebelumnya.'
            : 'Lengkapi detail kategori kamar beserta kapasitas dan tarif per malam.'
        }
        onClose={closeModal}
      >
        {formError && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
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

          <div className="mt-6 flex justify-end gap-2.5 border-t border-[#C4A46A]/20 pt-4">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={closeModal}
              className="btn-4space-secondary rounded-lg px-4 py-2 text-sm"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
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
        description="Tipe kamar ini akan dihapus secara permanen dari daftar dan tidak dapat dikembalikan."
        variant="danger"
        confirmLabel="Ya, Hapus Tipe Kamar"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
