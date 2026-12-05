import { Suspense } from 'react';
import RouteGuard from '@/components/auth/RouteGuard';
import TamuPortalClient from '@/components/tamu/TamuPortalClient';

export const metadata = {
  title: 'Akun Tamu | 4SPACE Hotel & Homestay',
  description: 'Kelola rencana menginap, pemesanan kamar, pembayaran, serta konfirmasi kedatangan dan kepulangan Anda di 4SPACE.',
};

export default function PortalTamuPage() {
  return (
    <RouteGuard allowedRoles={['tamu']}>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F2EEE4] text-sm text-[#52615B]">
            Menyiapkan halaman tamu...
          </div>
        }
      >
        <TamuPortalClient />
      </Suspense>
    </RouteGuard>
  );
}
