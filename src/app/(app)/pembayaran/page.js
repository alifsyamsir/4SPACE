'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useToast } from '@/components/ui/ToastProvider';
import PageHeader from '@/components/ui/PageHeader';
import DataTable from '@/components/ui/DataTable';
import StatusBadge from '@/components/ui/StatusBadge';
import CurrencyText from '@/components/ui/CurrencyText';
import PaymentModal from '@/components/payments/PaymentModal';
import { SelectInput, TextInput } from '@/components/ui/FormField';
import { paymentsApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import {
  PAYMENT_METHOD_OPTIONS,
  formatDateID,
  formatPaymentMethod,
} from '@/lib/format';

export default function PembayaranPage() {
  const toast = useToast();

  const [payments, setPayments] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [transactionType, setTransactionType] = useState('');
  const [validationStatus, setValidationStatus] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [validatingId, setValidatingId] = useState(null);

  const loadPayments = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await paymentsApi.list({
        search: search.trim() || undefined,
        transaction_type: transactionType || undefined,
        validation_status: validationStatus || undefined,
        payment_method: paymentMethod || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        page,
        limit: 10,
      });
      setPayments(res.data || []);
      setPagination(res.meta || null);
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setIsLoading(false);
    }
  }, [search, transactionType, validationStatus, paymentMethod, dateFrom, dateTo, page, toast]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPayments();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadPayments]);

  const handleResetFilters = () => {
    setSearch('');
    setTransactionType('');
    setValidationStatus('');
    setPaymentMethod('');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const handleValidatePayment = async (paymentId, action) => {
    setValidatingId(paymentId);
    try {
      const res = await paymentsApi.validate(paymentId, { action });
      toast.success(res.message || 'Status pembayaran diperbarui.');
      await loadPayments();
    } catch (err) {
      toast.error(extractFormErrors(err).message);
    } finally {
      setValidatingId(null);
    }
  };

  const columns = [
    {
      key: 'payment_date',
      label: 'Tanggal',
      render: (row) => (
        <span className="whitespace-nowrap text-[#1C2622]">
          {formatDateID(row.payment_date)}
        </span>
      ),
    },
    {
      key: 'transaction_type',
      label: 'Tipe',
      render: (row) => <StatusBadge type="transaction" value={row.transaction_type} />,
    },
    {
      key: 'reservation_code',
      label: 'Kode Booking',
      render: (row) => (
        <Link
          href={`/reservasi/${row.reservation_id}`}
          className="font-mono text-xs font-semibold uppercase text-[#1B5140] underline-offset-4 hover:underline"
        >
          {row.reservation_code}
        </Link>
      ),
    },
    {
      key: 'guest_name',
      label: 'Nama Tamu',
      render: (row) => <span className="font-medium text-[#1C2622]">{row.guest_name}</span>,
    },
    {
      key: 'payment_method',
      label: 'Metode',
      render: (row) => (
        <span className="text-[#52615B]">{formatPaymentMethod(row.payment_method)}</span>
      ),
    },
    {
      key: 'amount',
      label: 'Nominal',
      align: 'right',
      render: (row) => {
        const isRefund = row.transaction_type === 'refund';
        return (
          <CurrencyText
            amount={isRefund ? -Number(row.amount) : row.amount}
            className={`font-semibold ${isRefund ? 'text-rose-700' : 'text-[#1B5140]'}`}
          />
        );
      },
    },
    {
      key: 'validation_status',
      label: 'Validasi',
      render: (row) => <StatusBadge type="payment_validation" value={row.validation_status} />,
    },
    {
      key: 'recorded_by_name',
      label: 'Petugas Pencatat',
      render: (row) => (
        <div>
          <p className="text-[#1C2622]">{row.recorded_by_name}</p>
          {row.validated_by_name && (
            <p className="text-[11px] text-[#52615B]">Diverifikasi: {row.validated_by_name}</p>
          )}
        </div>
      ),
    },
    {
      key: 'notes',
      label: 'Catatan',
      render: (row) => (
        <span className="line-clamp-1 max-w-xs text-xs text-[#52615B]">
          {row.validation_note || row.notes || '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        if (row.validation_status !== 'menunggu') {
          return (
            <Link
              href={`/reservasi/${row.reservation_id}`}
              className="btn-4space-secondary rounded-lg px-3 py-1.5 text-xs"
            >
              Reservasi
            </Link>
          );
        }
        const busy = validatingId === row.id;
        return (
          <div className="flex items-center justify-end gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleValidatePayment(row.id, 'approve')}
              className="btn-4space-primary rounded-lg px-3 py-1.5 text-xs"
            >
              {row.transaction_type === 'refund' ? 'Konfirmasi Refund' : 'Verifikasi'}
            </button>
            {row.transaction_type === 'pembayaran' && (
              <button
                type="button"
                disabled={busy}
                onClick={() => handleValidatePayment(row.id, 'reject')}
                className="btn-4space-danger-outline rounded-lg px-3 py-1.5 text-xs font-semibold"
              >
                Tolak
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Pembayaran"
        subtitle="Kelola penerimaan pembayaran tamu, verifikasi transfer, dan catatan pengembalian dana."
        actions={
          <button
            type="button"
            onClick={() => setPaymentModalOpen(true)}
            className="btn-4space-primary rounded-lg px-4 py-2 text-sm"
          >
            Catat Pembayaran
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="surface-4space mb-5 space-y-3 rounded-xl p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <TextInput
            name="search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode reservasi atau nama tamu..."
            className="lg:col-span-2"
          />

          <SelectInput
            name="transaction_type"
            value={transactionType}
            onChange={(e) => {
              setTransactionType(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Jenis Transaksi</option>
            <option value="pembayaran">Pembayaran Masuk</option>
            <option value="refund">Pengembalian Dana (Refund)</option>
          </SelectInput>

          <SelectInput
            name="payment_method"
            value={paymentMethod}
            onChange={(e) => {
              setPaymentMethod(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua Metode</option>
            {PAYMENT_METHOD_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </SelectInput>

          <button
            type="button"
            onClick={handleResetFilters}
            className="btn-4space-secondary rounded-lg px-3.5 py-2 text-xs"
          >
            Atur Ulang
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[#C4A46A]/20 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#52615B]">
              Status Verifikasi
            </label>
            <SelectInput
              name="validation_status"
              value={validationStatus}
              onChange={(e) => {
                setValidationStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Status</option>
              <option value="menunggu">Menunggu Verifikasi</option>
              <option value="tervalidasi">Terverifikasi</option>
              <option value="ditolak">Ditolak</option>
            </SelectInput>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#52615B]">
              Dari Tanggal
            </label>
            <TextInput
              name="date_from"
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#52615B]">
              Sampai Tanggal
            </label>
            <TextInput
              name="date_to"
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={payments}
        isLoading={isLoading}
        tableLabel="Daftar transaksi pembayaran dan refund"
        emptyMessage="Belum ada catatan pembayaran yang sesuai dengan pencarian."
        pagination={pagination}
        onPageChange={(nextPage) => setPage(nextPage)}
      />

      <PaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        onSuccess={() => loadPayments()}
      />
    </div>
  );
}