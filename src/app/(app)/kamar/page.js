'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import StatusBadge from '@/components/ui/StatusBadge';
import CurrencyText from '@/components/ui/CurrencyText';
import DataTable from '@/components/ui/DataTable';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {
  FormField,
  SelectInput,
  TextInput,
  getFieldError,
} from '@/components/ui/FormField';
import { roomsApi, roomTypesApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';

const EMPTY_FORM = {
  room_number: '',
  room_type_id: '',
  floor: '1',
  status: 'tersedia',
};

const CARD_ACCENT = {
  tersedia: 'border-emerald-200 hover:border-emerald-300',
  terisi: 'border-blue-200 hover:border-blue-300',
  perawatan: 'border-amber-200 hover:border-amber-300',
};

export default function KamarPage() {
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [rooms, setRooms] = useState([]);
  const [roomTypes, setRoomTypes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'table'
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roomTypeFilter, setRoomTypeFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [statusDialog, setStatusDialog] = useState(null); // { room, nextStatus }
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    let active = true;
    roomTypesApi
      .list()
      .then((res) => {
        if (active) setRoomTypes(res.data || []);
      })
      .catch((err) => {
        if (active) toast.error(extractFormErrors(err).message);
      });
    return () => {
      active = false;
    };
  }, [toast]);

  const loadRooms = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await roomsApi.list({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        room_type_id: roomTypeFilter || undefined,
      });
      setRooms(res.data || []);
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [search, statusFilter, roomTypeFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRooms();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadRooms]);

  const roomsByFloor = useMemo(() => {
    const map = new Map();
    for (const room of rooms) {
      const fl = room.floor ?? 1;
      if (!map.has(fl)) map.set(fl, []);
      map.get(fl).push(room);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [rooms]);

  const statusCounts = useMemo(() => {
    const counts = { tersedia: 0, terisi: 0, perawatan: 0 };
    for (const r of rooms) {
      if (r.status in counts) counts[r.status] += 1;
    }
    return counts;
  }, [rooms]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm({
      ...EMPTY_FORM,
      room_type_id: roomTypes[0]?.id ? String(roomTypes[0].id) : '',
    });
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (room) => {
    setEditingItem(room);
    setForm({
      room_number: room.room_number || '',
      room_type_id: String(room.room_type_id ?? ''),
      floor: String(room.floor ?? 1),
      status: room.status || 'tersedia',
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
      room_number: form.room_number.trim(),
      room_type_id: form.room_type_id === '' ? '' : Number(form.room_type_id),
      floor: form.floor === '' ? '' : Number(form.floor),
    };

    // Status 'terisi' tidak boleh dikirim pada PUT manual (hanya berubah via check-in/out)
    if (!editingItem || editingItem.status !== 'terisi') {
      payload.status = form.status;
    }

    setIsSubmitting(true);
    try {
      if (editingItem) {
        const res = await roomsApi.update(editingItem.id, payload);
        toast.success(res.message || 'Kamar berhasil diperbarui.');
      } else {
        const res = await roomsApi.create(payload);
        toast.success(res.message || 'Kamar berhasil ditambahkan.');
      }
      setModalOpen(false);
      await loadRooms();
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

  const handleConfirmStatusChange = async () => {
    if (!statusDialog) return;
    setIsUpdatingStatus(true);
    try {
      const res = await roomsApi.update(statusDialog.room.id, {
        status: statusDialog.nextStatus,
      });
      toast.success(
        res.message ||
          `Status kamar ${statusDialog.room.room_number} diubah menjadi ${statusDialog.nextStatus}.`
      );
      setStatusDialog(null);
      await loadRooms();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await roomsApi.remove(deleteTarget.id);
      toast.success(res.message || 'Kamar berhasil dihapus.');
      setDeleteTarget(null);
      await loadRooms();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  const openQuickStatusDialog = (room) => {
    if (room.status === 'terisi') return;
    const nextStatus = room.status === 'perawatan' ? 'tersedia' : 'perawatan';
    setStatusDialog({ room, nextStatus });
  };

  const columns = [
    {
      key: 'room_number',
      label: 'No. Kamar',
      render: (row) => (
        <span className="font-mono text-sm font-bold text-slate-800">{row.room_number}</span>
      ),
    },
    {
      key: 'room_type_name',
      label: 'Tipe Kamar',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-800">{row.room_type_name}</p>
          <p className="text-xs text-slate-500">Kapasitas {row.capacity} tamu</p>
        </div>
      ),
    },
    {
      key: 'floor',
      label: 'Lantai',
      align: 'right',
      render: (row) => <span className="tabular-nums text-slate-700">Lantai {row.floor}</span>,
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
      key: 'status',
      label: 'Status',
      render: (row) => <StatusBadge type="room" value={row.status} />,
    },
    ...(isAdmin
      ? [
          {
            key: 'actions',
            label: 'Aksi',
            align: 'right',
            render: (row) => {
              const isOccupied = row.status === 'terisi';
              return (
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={isOccupied}
                    title={
                      isOccupied
                        ? 'Kamar sedang terisi (status berubah otomatis saat check-out)'
                        : row.status === 'perawatan'
                          ? 'Kembalikan kamar ke status Tersedia'
                          : 'Tandai kamar sedang Perawatan'
                    }
                    onClick={() => openQuickStatusDialog(row)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      isOccupied
                        ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                        : row.status === 'perawatan'
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                          : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    {row.status === 'perawatan' ? 'Set Tersedia' : 'Set Perawatan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(row)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(row)}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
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
        title="Manajemen Kamar"
        subtitle="Pantau dan kelola unit kamar fisik, lantai, serta status operasional."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === 'grid'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                Grid Visual
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === 'table'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                Tabel Data
              </button>
            </div>

            {isAdmin ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
              >
                + Tambah Kamar
              </button>
            ) : (
              <span className="inline-flex items-center rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                Mode Lihat (Read-only)
              </span>
            )}
          </div>
        }
      />

      {/* Ringkasan Status Singkat + Filter Bar */}
      <div className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
            <span className="font-medium text-slate-500">Ringkasan Tampil:</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium tabular-nums text-emerald-700">
              {statusCounts.tersedia} Tersedia
            </span>
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 font-medium tabular-nums text-blue-700">
              {statusCounts.terisi} Terisi
            </span>
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 font-medium tabular-nums text-amber-700">
              {statusCounts.perawatan} Perawatan
            </span>
          </div>
          <span className="text-xs tabular-nums text-slate-500">
            Total {rooms.length} kamar
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor kamar (misal: 101, 202)..."
            className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
          />

          <SelectInput
            name="status_filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="">Semua Status Kamar</option>
            <option value="tersedia">Tersedia</option>
            <option value="terisi">Terisi</option>
            <option value="perawatan">Perawatan</option>
          </SelectInput>

          <SelectInput
            name="room_type_filter"
            value={roomTypeFilter}
            onChange={(e) => setRoomTypeFilter(e.target.value)}
          >
            <option value="">Semua Tipe Kamar</option>
            {roomTypes.map((rt) => (
              <option key={rt.id} value={rt.id}>
                {rt.name}
              </option>
            ))}
          </SelectInput>
        </div>
      </div>

      {/* Konten Grid Visual atau Tabel Data */}
      {viewMode === 'table' ? (
        <DataTable
          columns={columns}
          data={rooms}
          isLoading={isLoading}
          emptyMessage="Tidak ada kamar yang sesuai dengan filter."
        />
      ) : isLoading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div
              key={idx}
              className="h-40 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
            />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 shadow-xs">
          Tidak ada kamar yang sesuai dengan filter.
        </div>
      ) : (
        <div className="space-y-6">
          {roomsByFloor.map(([floorNumber, floorRooms]) => (
            <section key={floorNumber} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600">
                  Lantai {floorNumber}
                </h2>
                <span className="text-xs tabular-nums text-slate-400">
                  {floorRooms.length} unit
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {floorRooms.map((room) => {
                  const isOccupied = room.status === 'terisi';
                  return (
                    <div
                      key={room.id}
                      className={`flex flex-col justify-between rounded-xl border bg-white p-4 shadow-xs transition ${
                        CARD_ACCENT[room.status] || 'border-slate-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-lg font-bold text-slate-800">
                              Kamar {room.room_number}
                            </span>
                            <p className="text-xs font-medium text-slate-500">
                              {room.room_type_name} &middot; {room.capacity} tamu
                            </p>
                          </div>
                          <StatusBadge type="room" value={room.status} />
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                          <span className="text-xs text-slate-500">Tarif / malam</span>
                          <CurrencyText
                            amount={room.price_per_night}
                            className="font-semibold text-slate-800"
                          />
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                          <button
                            type="button"
                            disabled={isOccupied}
                            title={
                              isOccupied
                                ? 'Kamar sedang terisi (berubah otomatis saat check-out)'
                                : room.status === 'perawatan'
                                  ? 'Kembalikan ke Tersedia'
                                  : 'Set Perawatan'
                            }
                            onClick={() => openQuickStatusDialog(room)}
                            className={`flex-1 rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                              isOccupied
                                ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                                : room.status === 'perawatan'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                  : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            }`}
                          >
                            {room.status === 'perawatan' ? 'Tersedia' : 'Perawatan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(room)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(room)}
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-100"
                          >
                            Hapus
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Modal Form 2 Kolom Tambah / Ubah Kamar */}
      <Modal
        open={modalOpen}
        title={editingItem ? `Ubah Kamar ${editingItem.room_number}` : 'Tambah Kamar Baru'}
        subtitle="Tentukan nomor kamar, tipe kamar, lantai, serta status operasional."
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
              label="Nomor Kamar"
              htmlFor="rm-number"
              required
              error={getFieldError(fieldErrors, 'room_number')}
            >
              <TextInput
                id="rm-number"
                name="room_number"
                maxLength={20}
                placeholder="Contoh: 101, 205"
                value={form.room_number}
                onChange={(e) => handleFieldChange('room_number', e.target.value)}
                error={getFieldError(fieldErrors, 'room_number')}
              />
            </FormField>

            <FormField
              label="Tipe Kamar"
              htmlFor="rm-type"
              required
              error={getFieldError(fieldErrors, 'room_type_id')}
            >
              <SelectInput
                id="rm-type"
                name="room_type_id"
                value={form.room_type_id}
                onChange={(e) => handleFieldChange('room_type_id', e.target.value)}
                error={getFieldError(fieldErrors, 'room_type_id')}
              >
                <option value="">Pilih tipe kamar...</option>
                {roomTypes.map((rt) => (
                  <option key={rt.id} value={rt.id}>
                    {rt.name} ({rt.capacity} tamu)
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField
              label="Lantai"
              htmlFor="rm-floor"
              required
              error={getFieldError(fieldErrors, 'floor')}
            >
              <TextInput
                id="rm-floor"
                name="floor"
                type="number"
                min="1"
                step="1"
                value={form.floor}
                onChange={(e) => handleFieldChange('floor', e.target.value)}
                error={getFieldError(fieldErrors, 'floor')}
                className="tabular-nums text-right"
              />
            </FormField>

            <FormField
              label="Status Operasional"
              htmlFor="rm-status"
              error={getFieldError(fieldErrors, 'status')}
              hint={
                editingItem?.status === 'terisi'
                  ? "Kamar sedang 'terisi' dan hanya kembali 'tersedia' melalui check-out."
                  : "Status 'terisi' hanya diatur otomatis melalui proses check-in."
              }
            >
              {editingItem?.status === 'terisi' ? (
                <input
                  id="rm-status"
                  type="text"
                  disabled
                  value="Terisi (Terkunci)"
                  className="block w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500"
                />
              ) : (
                <SelectInput
                  id="rm-status"
                  name="status"
                  value={form.status}
                  onChange={(e) => handleFieldChange('status', e.target.value)}
                  error={getFieldError(fieldErrors, 'status')}
                >
                  <option value="tersedia">Tersedia</option>
                  <option value="perawatan">Perawatan</option>
                </SelectInput>
              )}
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
              {isSubmitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Kamar'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Dialog Konfirmasi Ubah Status Perawatan / Tersedia */}
      <ConfirmDialog
        open={Boolean(statusDialog)}
        title={`Ubah Status Kamar ${statusDialog?.room?.room_number}?`}
        description={
          statusDialog?.nextStatus === 'perawatan'
            ? `Kamar ${statusDialog?.room?.room_number} akan ditandai sebagai Perawatan dan tidak dapat dipilih pada reservasi baru.`
            : `Kamar ${statusDialog?.room?.room_number} akan dikembalikan ke status Tersedia dan siap dipesan.`
        }
        variant="primary"
        confirmLabel={
          statusDialog?.nextStatus === 'perawatan' ? 'Ya, Set Perawatan' : 'Ya, Set Tersedia'
        }
        isLoading={isUpdatingStatus}
        onConfirm={handleConfirmStatusChange}
        onCancel={() => setStatusDialog(null)}
      />

      {/* Dialog Konfirmasi Hapus Kamar */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Hapus Kamar ${deleteTarget?.room_number}?`}
        description="Kamar yang sudah memiliki riwayat reservasi tidak dapat dihapus. Lanjutkan penghapusan?"
        variant="danger"
        confirmLabel="Ya, Hapus Kamar"
        isLoading={isDeleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
