import { Suspense } from 'react';
import RouteGuard from '@/components/auth/RouteGuard';
import TamuPortalClient from '@/components/tamu/TamuPortalClient';

export const metadata = {
  title: 'Portal Tamu — 4SPACE',
  description: 'Booking kamar, pembayaran, serta konfirmasi check-in dan check-out untuk akun tamu 4SPACE.',
};

export default function PortalTamuPage() {
  return (
    <RouteGuard allowedRoles={['tamu']}>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#F7F6F2] text-sm text-slate-500">
            Memuat portal tamu...
          </div>
        }
      >
        <TamuPortalClient />
      </Suspense>
    </RouteGuard>
  );
}
