'use client';

import { useEffect, useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';
import CurrencyText from '@/components/ui/CurrencyText';
import StatusBadge from '@/components/ui/StatusBadge';
import {
  FormField,
  SelectInput,
  TextareaInput,
  TextInput,
  getFieldError,
} from '@/components/ui/FormField';
import { paymentsApi, reservationsApi } from '@/lib/api/endpoints';
import { extractFormErrors } from '@/lib/api/client';
import {
  PAYMENT_METHOD_OPTIONS,
  formatRupiah,
  getTodayDateString,
} from '@/lib/format';
import { useToast } from '@/components/ui/ToastProvider';

function PaymentModalForm({ onClose, onSuccess, fixedReservation }) {
  const toast = useToast();

  const initialRemaining = Number(
    fixedReservation?.billing?.remaining_balance ?? fixedReservation?.remaining_balance ?? 0
  );

  const [eligibleReservations, setEligibleReservations] = useState([]);
  const [loadingReservations, setLoadingReservations] = useState(!fixedReservation);

  const [reservationId, setReservationId] = useState(
    fixedReservation ? String(fixedReservation.id) : ''
  );
  const [paymentDate, setPaymentDate] = useState(() => getTodayDateString());
  const [amount, setAmount] = useState(initialRemaining > 0 ? String(initialRemaining) : '');
  const [paymentMethod, setPaymentMethod] = useState('transfer_bank');
  const [notes, setNotes] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (fixedReservation) return;

    let active = true;
    reservationsApi
      .list({ limit: 100 })
      .then((res) => {
        if (!active) return;
        const rows = (res.data || []).filter(
          (r) => ['dipesan', 'check_in'].includes(r.status) && r.payment_status !== 'lunas'
        );
        setEligibleReservations(rows);
      })
      .catch((err) => {
        if (active) setFormError(extractFormErrors(err).message);
      })
      .finally(() => {
        if (active) setLoadingReservations(false);
      });

    return () => {
      active = false;
    };
  }, [fixedReservation]);

  const selectedReservation = useMemo(() => {
    if (fixedReservation) {
      return {
        id: fixedReservation.id,
        reservation_code: fixedReservation.reservation_code,
        guest_name: fixedReservation.guest?.full_name || fixedReservation.guest_name,
        total_amount:
          fixedReservation.billing?.total_amount ?? fixedReservation.total_amount ?? 0,
        net_paid: fixedReservation.billing?.net_paid ?? fixedReservation.net_paid ?? 0,
        remaining_balance:
          fixedReservation.billing?.remaining_balance ?? fixedReservation.remaining_balance ?? 0,
        payment_status:
          fixedReservation.billing?.payment_status ?? fixedReservation.payment_status,
      };
    }
    return eligibleReservations.find((r) => String(r.id) === String(reservationId)) || null;
  }, [fixedReservation, eligibleReservations, reservationId]);

  const remainingBalance = Number(selectedReservation?.remaining_balance ?? 0);

  const handleSelectReservation = (nextId) => {
    setReservationId(nextId);
    if (fieldErrors.reservation_id) {
      setFieldErrors((prev) => ({ ...prev, reservation_id: '' }));
    }
    const found = eligibleReservations.find((r) => String(r.id) === String(nextId));
    if (found && Number(found.remaining_balance) > 0) {
      setAmount(String(found.remaining_balance));
    } else {
      setAmount('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFieldErrors({});

    const payload = {
      reservation_id: reservationId === '' ? '' : Number(reservationId),
      payment_date: paymentDate,
      amount: amount === '' ? '' : Number(amount),
      payment_method: paymentMethod,
      notes: notes.trim() || null,
    };

    setIsSubmitting(true);
    try {
      const res = await paymentsApi.create(payload);
      toast.success(res.message || 'Pembayaran berhasil dicatat.');
      onSuccess?.(res.data);
      onClose?.();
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

  return (
    <Modal
      open
      title="Catat Pembayaran Reservasi"
      subtitle="Catat penerimaan DP, cicilan, atau pelunasan tagihan tamu."
      onClose={() => !isSubmitting && onClose?.()}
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
            label="Reservasi Terkait"
            htmlFor="pay-reservation-id"
            required
            error={getFieldError(fieldErrors, 'reservation_id')}
            className="sm:col-span-2"
          >
            {fixedReservation ? (
              <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm">
                <div>
                  <span className="font-mono text-xs font-semibold uppercase text-slate-800">
                    {selectedReservation?.reservation_code}
                  </span>
                  <span className="ml-2 text-slate-600">
                    &mdash; {selectedReservation?.guest_name}
                  </span>
                </div>
                {selectedReservation?.payment_status && (
                  <StatusBadge type="payment" value={selectedReservation.payment_status} />
                )}
              </div>
            ) : (
              <SelectInput
                id="pay-reservation-id"
                name="reservation_id"
                disabled={loadingReservations}
                value={reservationId}
                onChange={(e) => handleSelectReservation(e.target.value)}
                error={getFieldError(fieldErrors, 'reservation_id')}
              >
                <option value="">
                  {loadingReservations
                    ? 'Memuat reservasi aktif...'
                    : 'Pilih kode reservasi yang belum lunas...'}
                </option>
                {eligibleReservations.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.reservation_code} — {r.guest_name} (Sisa {formatRupiah(r.remaining_balance)})
                  </option>
                ))}
              </SelectInput>
            )}
          </FormField>

          {selectedReservation && (
            <div className="sm:col-span-2 grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div>
                <p className="text-slate-500">Total Tagihan</p>
                <p className="mt-1 text-sm font-semibold text-slate-800">
                  <CurrencyText amount={selectedReservation.total_amount} />
                </p>
              </div>
              <div>
                <p className="text-slate-500">Sudah Dibayar</p>
                <p className="mt-1 text-sm font-semibold text-emerald-700">
                  <CurrencyText amount={selectedReservation.net_paid} />
                </p>
              </div>
              <div>
                <p className="text-slate-500">Sisa Tagihan</p>
                <p className="mt-1 text-sm font-bold text-rose-600">
                  <CurrencyText amount={remainingBalance} />
                </p>
              </div>
            </div>
          )}

          <FormField
            label="Tanggal Pembayaran"
            htmlFor="pay-date"
            required
            error={getFieldError(fieldErrors, 'payment_date')}
          >
            <TextInput
              id="pay-date"
              name="payment_date"
              type="date"
              value={paymentDate}
              onChange={(e) => {
                setPaymentDate(e.target.value);
                if (fieldErrors.payment_date) {
                  setFieldErrors((prev) => ({ ...prev, payment_date: '' }));
                }
              }}
              error={getFieldError(fieldErrors, 'payment_date')}
            />
          </FormField>

          <FormField
            label="Metode Pembayaran"
            htmlFor="pay-method"
            required
            error={getFieldError(fieldErrors, 'payment_method')}
          >
            <SelectInput
              id="pay-method"
              name="payment_method"
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                if (fieldErrors.payment_method) {
                  setFieldErrors((prev) => ({ ...prev, payment_method: '' }));
                }
              }}
              error={getFieldError(fieldErrors, 'payment_method')}
            >
              {PAYMENT_METHOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </SelectInput>
          </FormField>

          <FormField
            label="Jumlah Bayar (Rp)"
            htmlFor="pay-amount"
            required
            error={getFieldError(fieldErrors, 'amount')}
            className="sm:col-span-2"
            hint={
              selectedReservation
                ? `Maksimal sesuai sisa tagihan: ${formatRupiah(remainingBalance)}`
                : undefined
            }
          >
            <div className="space-y-2">
              <TextInput
                id="pay-amount"
                name="amount"
                type="number"
                min="1"
                step="1000"
                placeholder="Masukkan nominal pembayaran"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (fieldErrors.amount) {
                    setFieldErrors((prev) => ({ ...prev, amount: '' }));
                  }
                }}
                error={getFieldError(fieldErrors, 'amount')}
                className="tabular-nums text-right font-semibold"
              />
              {selectedReservation && remainingBalance > 0 && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setAmount(String(Math.max(1, Math.round(remainingBalance * 0.5))))}
                    className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-100"
                  >
                    50% ({formatRupiah(Math.max(1, Math.round(remainingBalance * 0.5)))})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAmount(String(remainingBalance))}
                    className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                  >
                    Lunasi Sisa ({formatRupiah(remainingBalance)})
                  </button>
                </div>
              )}
            </div>
          </FormField>

          <FormField
            label="Catatan Transaksi"
            htmlFor="pay-notes"
            error={getFieldError(fieldErrors, 'notes')}
            className="sm:col-span-2"
          >
            <TextareaInput
              id="pay-notes"
              name="notes"
              rows={2}
              placeholder="Contoh: Pembayaran DP 50% via transfer BCA"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              error={getFieldError(fieldErrors, 'notes')}
            />
          </FormField>
        </div>

        <div className="mt-6 flex justify-end gap-2.5 border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting || !reservationId}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? 'Menyimpan...' : 'Simpan Pembayaran'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/**
 * Modal pencatatan pembayaran masuk (DP / cicilan / pelunasan) yang terhubung ke reservasi.
 */
export default function PaymentModal({ open, onClose, onSuccess, fixedReservation = null }) {
  if (!open) return null;
  return (
    <PaymentModalForm
      key={fixedReservation?.id ? `fixed-${fixedReservation.id}` : 'general'}
      onClose={onClose}
      onSuccess={onSuccess}
      fixedReservation={fixedReservation}
    />
  );
}
