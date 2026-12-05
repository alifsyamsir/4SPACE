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
  tersedia: 'border-[#1B5140]/25 hover:border-[#1B5140]/45',
  terisi: 'border-sky-800/20 hover:border-sky-800/40',
  perawatan: 'border-[#C4A46A]/45 hover:border-[#C4A46A]/75',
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
        <span className="font-mono text-sm font-bold text-[#1C2622]">{row.room_number}</span>
      ),
    },
    {
      key: 'room_type_name',
      label: 'Tipe Kamar',
      render: (row) => (
        <div>
          <p className="font-medium text-[#1C2622]">{row.room_type_name}</p>
          <p className="text-xs text-[#52615B]">Kapasitas {row.capacity} tamu</p>
        </div>
      ),
    },
    {
      key: 'floor',
      label: 'Lantai',
      align: 'right',
      render: (row) => <span className="tabular-nums text-[#52615B]">Lantai {row.floor}</span>,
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
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                      isOccupied
                        ? 'cursor-not-allowed border border-[#C4A46A]/20 bg-[#E9E3D3]/70 text-[#52615B]/60'
                        : row.status === 'perawatan'
                          ? 'btn-4space-soft'
                          : 'border border-[#C4A46A]/45 bg-[#DFC896]/25 text-[#6D5526] hover:bg-[#DFC896]/40 cursor-pointer'
                    }`}
                  >
                    {row.status === 'perawatan' ? 'Set Tersedia' : 'Set Perawatan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditModal(row)}
                    className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
                  >
                    Ubah
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(row)}
                    className="btn-4space-danger-outline rounded-lg px-3 py-1.5 text-xs"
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
        title="Kamar"
        subtitle="Pantau kondisi setiap kamar berdasarkan lantai dan kelola kesiapannya."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#C4A46A]/30 bg-[#FCFBF8] p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode('grid')}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === 'grid'
                    ? 'bg-[#1B5140] text-[#F2EEE4] shadow-xs'
                    : 'text-[#52615B] hover:text-[#1B5140]'
                }`}
              >
                Tampilan Denah
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  viewMode === 'table'
                    ? 'bg-[#1B5140] text-[#F2EEE4] shadow-xs'
                    : 'text-[#52615B] hover:text-[#1B5140]'
                }`}
              >
                Tabel
              </button>
            </div>

            {isAdmin ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
              >
                Tambah Kamar
              </button>
            ) : (
              <span className="inline-flex items-center rounded-full border border-[#C4A46A]/35 bg-[#F2EEE4] px-3 py-1 text-xs font-medium text-[#52615B]">
                Mode Tinjau
              </span>
            )}
          </div>
        }
      />

      {/* Ringkasan Status Singkat + Filter Bar */}
      <div className="surface-4space mb-5 space-y-3 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C4A46A]/20 pb-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52615B]">
            <span className="font-medium text-[#52615B]">Ringkasan Tampil:</span>
            <span className="rounded-full bg-[#1B5140]/10 px-2.5 py-0.5 font-medium tabular-nums text-[#1B5140]">
              {statusCounts.tersedia} Tersedia
            </span>
            <span className="rounded-full bg-sky-900/10 px-2.5 py-0.5 font-medium tabular-nums text-sky-900">
              {statusCounts.terisi} Terisi
            </span>
            <span className="rounded-full bg-[#DFC896]/35 px-2.5 py-0.5 font-medium tabular-nums text-[#6D5526]">
              {statusCounts.perawatan} Perawatan
            </span>
          </div>
          <span className="text-xs tabular-nums text-[#52615B]">
            Total {rooms.length} kamar
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor kamar (misal: 101, 202)..."
            className="block w-full rounded-xl border border-[#C4A46A]/45 bg-[#FCFBF8] px-3.5 py-2 text-sm text-[#1C2622] placeholder:text-[#52615B]/60 focus:border-[#1B5140] focus:outline-none focus:ring-2 focus:ring-[#1B5140]/18"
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
              className="h-40 animate-pulse rounded-xl border border-[#C4A46A]/25 bg-[#FCFBF8] p-4"
            />
          ))}
        </div>
      ) : rooms.length === 0 ? (
        <div className="surface-4space p-12 text-center text-sm text-[#52615B]">
          Belum ada kamar yang sesuai dengan kriteria pencarian.
        </div>
      ) : (
        <div className="space-y-6">
          {roomsByFloor.map(([floorNumber, floorRooms]) => (
            <section key={floorNumber} className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-[#1B5140]">
                  Lantai {floorNumber}
                </h2>
                <span className="text-xs tabular-nums text-[#52615B]/75">
                  {floorRooms.length} unit
                </span>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {floorRooms.map((room) => {
                  const isOccupied = room.status === 'terisi';
                  return (
                    <div
                      key={room.id}
                      className={`flex flex-col justify-between rounded-xl border bg-[#FCFBF8] p-4 shadow-xs transition ${
                        CARD_ACCENT[room.status] || 'border-[#C4A46A]/25'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono text-lg font-bold text-[#1C2622]">
                              Kamar {room.room_number}
                            </span>
                            <p className="text-xs font-medium text-[#52615B]">
                              {room.room_type_name} &middot; {room.capacity} tamu
                            </p>
                          </div>
                          <StatusBadge type="room" value={room.status} />
                        </div>

                        <div className="mt-4 flex items-center justify-between border-t border-[#C4A46A]/20 pt-3 text-sm">
                          <span className="text-xs text-[#52615B]">Tarif / malam</span>
                          <CurrencyText
                            amount={room.price_per_night}
                            className="font-semibold text-[#1B5140]"
                          />
                        </div>
                      </div>

                      {isAdmin && (
                        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-[#C4A46A]/20 pt-3">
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
                            className={`flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                              isOccupied
                                ? 'cursor-not-allowed border border-[#C4A46A]/20 bg-[#E9E3D3]/70 text-[#52615B]/60'
                                : room.status === 'perawatan'
                                  ? 'btn-4space-soft'
                                  : 'border border-[#C4A46A]/45 bg-[#DFC896]/25 text-[#6D5526] hover:bg-[#DFC896]/40 cursor-pointer'
                            }`}
                          >
                            {room.status === 'perawatan' ? 'Tersedia' : 'Perawatan'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(room)}
                            className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
                          >
                            Ubah
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(room)}
                            className="btn-4space-danger-outline rounded-lg px-3 py-1.5 text-xs"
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
              label="Status Kamar"
              htmlFor="rm-status"
              error={getFieldError(fieldErrors, 'status')}
              hint={
                editingItem?.status === 'terisi'
                  ? 'Status kamar terisi akan otomatis kembali tersedia setelah tamu check-out.'
                  : 'Status Terisi diperbarui secara otomatis saat tamu check-in.'
              }
            >
              {editingItem?.status === 'terisi' ? (
                <input
                  id="rm-status"
                  type="text"
                  disabled
                  value="Terisi (Terkunci)"
                  className="block w-full cursor-not-allowed rounded-lg border border-[#C4A46A]/25 bg-[#E9E3D3]/70 px-3 py-2 text-sm text-[#52615B]"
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
