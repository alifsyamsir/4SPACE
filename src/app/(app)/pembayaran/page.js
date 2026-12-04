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
        <span className="whitespace-nowrap text-slate-700">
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
          className="font-mono text-xs font-semibold uppercase text-indigo-700 hover:underline"
        >
          {row.reservation_code}
        </Link>
      ),
    },
    {
      key: 'guest_name',
      label: 'Nama Tamu',
      render: (row) => <span className="font-medium text-slate-800">{row.guest_name}</span>,
    },
    {
      key: 'payment_method',
      label: 'Metode',
      render: (row) => (
        <span className="text-slate-700">{formatPaymentMethod(row.payment_method)}</span>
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
            className={`font-semibold ${isRefund ? 'text-rose-600' : 'text-emerald-700'}`}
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
      label: 'Penginput / Validasi',
      render: (row) => (
        <div>
          <p className="text-slate-700">{row.recorded_by_name}</p>
          {row.validated_by_name && (
            <p className="text-[11px] text-slate-400">Oleh: {row.validated_by_name}</p>
          )}
        </div>
      ),
    },
    {
      key: 'notes',
      label: 'Catatan',
      render: (row) => (
        <span className="line-clamp-1 max-w-xs text-xs text-slate-500">
          {row.validation_note || row.notes || '-'}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Aksi',
      align: 'right',
      render: (row) => {
        if (row.transaction_type !== 'pembayaran' || row.validation_status !== 'menunggu') {
          return (
            <Link
              href={`/reservasi/${row.reservation_id}`}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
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
              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Validasi
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleValidatePayment(row.id, 'reject')}
              className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
            >
              Tolak
            </button>
          </div>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="Riwayat & Input Pembayaran"
        subtitle="Pantau seluruh transaksi pembayaran masuk (DP/pelunasan) maupun pengembalian dana (refund)."
        actions={
          <button
            type="button"
            onClick={() => setPaymentModalOpen(true)}
            className="inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700"
          >
            + Catat Pembayaran
          </button>
        }
      />

      {/* Filter Bar */}
      <div className="mb-5 space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <TextInput
            name="search"
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari kode booking atau nama tamu..."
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
            <option value="">Semua Tipe Transaksi</option>
            <option value="pembayaran">Pembayaran Masuk</option>
            <option value="refund">Refund</option>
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
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
          >
            Reset Filter
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Status Validasi
            </label>
            <SelectInput
              name="validation_status"
              value={validationStatus}
              onChange={(e) => {
                setValidationStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Semua Status Validasi</option>
              <option value="menunggu">Menunggu Validasi</option>
              <option value="tervalidasi">Tervalidasi</option>
              <option value="ditolak">Ditolak</option>
            </SelectInput>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Transaksi Dari Tanggal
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
            <label className="mb-1 block text-xs font-medium text-slate-500">
              Transaksi Sampai Tanggal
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
        emptyMessage="Belum ada catatan transaksi pembayaran yang sesuai filter."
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
