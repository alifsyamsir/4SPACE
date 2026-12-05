'use client';

import { useCallback, useEffect, useState } from 'react';
import RouteGuard from '@/components/auth/RouteGuard';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import {
  FormField,
  SelectInput,
  TextInput,
  getFieldError,
  inputClassName,
} from '@/components/ui/FormField';
import { IconEye, IconEyeOff } from '@/components/icons';
import { usersApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import { formatDateID } from '@/lib/format';

const EMPTY_FORM = {
  full_name: '',
  username: '',
  role: 'resepsionis',
  password: '',
  is_active: true,
};

export default function PenggunaPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();

  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [activeFilter, setActiveFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [toggleTarget, setToggleTarget] = useState(null);
  const [isToggling, setIsToggling] = useState(false);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await usersApi.list({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        is_active: activeFilter || undefined,
      });
      setUsers(res.data || []);
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [search, roleFilter, activeFilter, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadUsers();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadUsers]);

  const openCreateModal = () => {
    setEditingItem(null);
    setForm(EMPTY_FORM);
    setShowPassword(false);
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setForm({
      full_name: item.full_name || '',
      username: item.username || '',
      role: item.role || 'resepsionis',
      password: '',
      is_active: Boolean(item.is_active),
    });
    setShowPassword(false);
    setFieldErrors({});
    setFormError('');
    setModalOpen(true);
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
    setIsSubmitting(true);

    try {
      if (editingItem) {
        const payload = {
          full_name: form.full_name.trim(),
          role: form.role,
          is_active: form.is_active,
          ...(form.password ? { password: form.password } : {}),
        };
        const res = await usersApi.update(editingItem.id, payload);
        toast.success(res.message || 'Pengguna berhasil diperbarui.');
      } else {
        const payload = {
          full_name: form.full_name.trim(),
          username: form.username.trim(),
          role: form.role,
          password: form.password,
          is_active: form.is_active,
        };
        const res = await usersApi.create(payload);
        toast.success(res.message || 'Pengguna berhasil ditambahkan.');
      }
      setModalOpen(false);
      await loadUsers();
    } catch (err) {
      const parsed = extractFormErrors(err);
      if (Object.keys(parsed.fieldErrors).length > 0) {
        setFieldErrors(parsed.fieldErrors);
      } else if (parsed.status === 409 && parsed.message.toLowerCase().includes('username')) {
        setFieldErrors({ username: parsed.message });
      } else {
        setFormError(parsed.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmToggleActive = async () => {
    if (!toggleTarget) return;
    setIsToggling(true);
    try {
      const nextActive = !toggleTarget.is_active;
      const res = await usersApi.update(toggleTarget.id, { is_active: nextActive });
      toast.success(
        res.message ||
          `Akun ${toggleTarget.username} berhasil ${nextActive ? 'diaktifkan' : 'dinonaktifkan'}.`
      );
      setToggleTarget(null);
      await loadUsers();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsToggling(false);
    }
  };

  const columns = [
    {
      key: 'full_name',
      label: 'Nama Lengkap',
      render: (row) => (
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[#1C2622]">{row.full_name}</span>
          {currentUser?.id === row.id && (
            <span className="rounded-full bg-[#1B5140]/10 px-2 py-0.5 text-[11px] font-medium text-[#1B5140]">
              Anda
            </span>
          )}
        </div>
      ),
    },
    {
      key: 'username',
      label: 'Username',
      render: (row) => (
        <span className="font-mono text-xs font-medium text-[#1C2622]">{row.username}</span>
      ),
    },
    {
      key: 'role',
      label: 'Peran',
      render: (row) => <StatusBadge type="role" value={row.role} />,
    },
    {
      key: 'is_active',
      label: 'Status Akun',
      render: (row) => <StatusBadge type="active" value={row.is_active} />,
    },
    {
      key: 'created_at',
      label: 'Terdaftar',
      render: (row) => (
        <span className="whitespace-nowrap text-xs text-[#52615B]">
          {formatDateID(row.created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        const isSelf = currentUser?.id === row.id;
        return (
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => openEditModal(row)}
              className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
            >
              Ubah Akun
            </button>
            <button
              type="button"
              disabled={isSelf && row.is_active}
              title={
                isSelf && row.is_active
                  ? 'Anda tidak dapat menonaktifkan akun yang sedang digunakan'
                  : row.is_active
                    ? 'Nonaktifkan akun pengguna'
                    : 'Aktifkan kembali akun pengguna'
              }
              onClick={() => setToggleTarget(row)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                isSelf && row.is_active
                  ? 'cursor-not-allowed border border-[#C4A46A]/20 bg-[#E9E3D3]/70 text-[#52615B]/60'
                  : row.is_active
                    ? 'btn-4space-danger-outline'
                    : 'btn-4space-soft'
              }`}
            >
              {row.is_active ? 'Nonaktifkan' : 'Aktifkan'}
            </button>
          </div>
        );
      },
    },
  ];

  const isEditingSelf = Boolean(editingItem && currentUser?.id === editingItem.id);

  return (
    <RouteGuard allowedRoles={['admin']}>
      <div>
        <PageHeader
          title="Pengguna"
          subtitle="Kelola akun staf dan tamu, atur peran akses, serta perbarui kata sandi."
          actions={
            <button
              type="button"
              onClick={openCreateModal}
              className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
            >
              Tambah Pengguna
            </button>
          }
        />

        {/* Filter Bar */}
        <div className="surface-4space mb-5 grid grid-cols-1 gap-3 p-4 sm:grid-cols-3">
          <TextInput
            name="search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama lengkap atau username..."
          />

          <SelectInput
            name="role_filter"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          >
            <option value="">Semua Peran</option>
            <option value="admin">Admin</option>
            <option value="resepsionis">Resepsionis</option>
            <option value="tamu">Tamu</option>
          </SelectInput>

          <SelectInput
            name="active_filter"
            value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)}
          >
            <option value="">Semua Status Akun</option>
            <option value="true">Aktif</option>
            <option value="false">Nonaktif</option>
          </SelectInput>
        </div>

        <DataTable
          tableLabel="Daftar akun pengguna"
          columns={columns}
          data={users}
          isLoading={isLoading}
          emptyMessage="Belum ada akun pengguna yang sesuai dengan filter Anda."
        />

        {/* Modal Tambah / Edit Pengguna 2 Kolom */}
        <Modal
          open={modalOpen}
          title={editingItem ? `Ubah Akun: ${editingItem.username}` : 'Tambah Pengguna Baru'}
          subtitle={
            editingItem
              ? 'Username bersifat tetap. Kosongkan kata sandi jika tidak ingin mengganti.'
              : 'Gunakan kata sandi minimal 8 karakter untuk menjaga keamanan akun.'
          }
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

          <form onSubmit={handleSubmit} noValidate>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField
                label="Nama Lengkap"
                htmlFor="usr-full-name"
                required
                error={getFieldError(fieldErrors, 'full_name')}
              >
                <TextInput
                  id="usr-full-name"
                  name="full_name"
                  maxLength={100}
                  value={form.full_name}
                  onChange={(e) => handleFieldChange('full_name', e.target.value)}
                  error={getFieldError(fieldErrors, 'full_name')}
                />
              </FormField>

              <FormField
                label="Username"
                htmlFor="usr-username"
                required={!editingItem}
                error={getFieldError(fieldErrors, 'username')}
                hint={editingItem ? 'Username tidak dapat diubah.' : 'Unik untuk login'}
              >
                <TextInput
                  id="usr-username"
                  name="username"
                  maxLength={50}
                  disabled={Boolean(editingItem)}
                  value={form.username}
                  onChange={(e) => handleFieldChange('username', e.target.value)}
                  error={getFieldError(fieldErrors, 'username')}
                  className={editingItem ? 'cursor-not-allowed bg-[#E9E3D3]/70 text-[#52615B] font-mono' : 'font-mono'}
                />
              </FormField>

              <FormField
                label="Peran (Role)"
                htmlFor="usr-role"
                required
                error={getFieldError(fieldErrors, 'role')}
              >
                <SelectInput
                  id="usr-role"
                  name="role"
                  value={form.role}
                  onChange={(e) => handleFieldChange('role', e.target.value)}
                  error={getFieldError(fieldErrors, 'role')}
                >
                  <option value="resepsionis">Resepsionis</option>
                  <option value="admin">Admin</option>
                  <option value="tamu">Tamu</option>
                </SelectInput>
              </FormField>

              <FormField
                label={editingItem ? 'Kata Sandi Baru (Opsional)' : 'Kata Sandi'}
                htmlFor="usr-password"
                required={!editingItem}
                error={getFieldError(fieldErrors, 'password')}
                hint="Minimal 8 karakter"
              >
                <div className="relative">
                  <input
                    id="usr-password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder={editingItem ? 'Kosongkan jika tetap' : 'Minimal 8 karakter'}
                    value={form.password}
                    onChange={(e) => handleFieldChange('password', e.target.value)}
                    aria-invalid={Boolean(getFieldError(fieldErrors, 'password'))}
                    className={inputClassName(
                      Boolean(getFieldError(fieldErrors, 'password')),
                      'pr-10'
                    )}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#52615B]/70 transition hover:text-[#1B5140]"
                  >
                    {showPassword ? <IconEyeOff className="h-4 w-4" /> : <IconEye className="h-4 w-4" />}
                  </button>
                </div>
              </FormField>

              <FormField
                label="Status Akun"
                htmlFor="usr-active"
                error={getFieldError(fieldErrors, 'is_active')}
                className="sm:col-span-2"
                hint={
                  isEditingSelf
                    ? 'Akun Anda yang sedang digunakan tidak dapat dinonaktifkan.'
                    : 'Akun nonaktif tidak dapat masuk, namun seluruh riwayat transaksi sebelumnya tetap tersimpan.'
                }
              >
                <label className="flex items-center gap-2.5 text-sm text-[#1C2622]">
                  <input
                    id="usr-active"
                    type="checkbox"
                    disabled={isEditingSelf}
                    checked={form.is_active}
                    onChange={(e) => handleFieldChange('is_active', e.target.checked)}
                    className="h-4 w-4 rounded border-[#C4A46A]/50 text-[#1B5140] accent-[#1B5140] focus:ring-[#1B5140] disabled:opacity-50"
                  />
                  <span>Akun aktif (dapat masuk ke 4SPACE)</span>
                </label>
              </FormField>
            </div>

            <div className="mt-6 flex justify-end gap-2.5 border-t border-[#C4A46A]/20 pt-4">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => setModalOpen(false)}
                className="btn-4space-secondary px-4 py-2 text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-4space-primary px-4 py-2 text-sm disabled:opacity-60"
              >
                {isSubmitting ? 'Menyimpan...' : editingItem ? 'Simpan Perubahan' : 'Simpan Pengguna'}
              </button>
            </div>
          </form>
        </Modal>

        {/* Dialog Konfirmasi Aktifkan / Nonaktifkan Pengguna */}
        <ConfirmDialog
          open={Boolean(toggleTarget)}
          title={
            toggleTarget?.is_active
              ? `Nonaktifkan Akun "${toggleTarget?.username}"?`
              : `Aktifkan Akun "${toggleTarget?.username}"?`
          }
          description={
            toggleTarget?.is_active
              ? 'Pengguna tidak akan dapat masuk kembali, sementara seluruh riwayat transaksi yang pernah dicatat tetap tersimpan utuh.'
              : 'Pengguna akan diizinkan kembali untuk masuk dan menjalankan tugas sesuai perannya.'
          }
          variant={toggleTarget?.is_active ? 'danger' : 'primary'}
          confirmLabel={toggleTarget?.is_active ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
          isLoading={isToggling}
          onConfirm={handleConfirmToggleActive}
          onCancel={() => setToggleTarget(null)}
        />
      </div>
    </RouteGuard>
  );
}
