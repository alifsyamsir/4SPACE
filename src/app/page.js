import GuestLandingClient from '@/components/guest/GuestLandingClient';
import { getPublicHotelOverview } from '@/lib/services/publicHotel';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: '4SPACE Hotel & Homestay | Kenyamanan dalam Setiap Ruang',
  description:
    'Jelajahi pilihan kamar, periksa ketersediaan tanggal menginap, dan rencanakan waktu istirahat Anda bersama 4SPACE Hotel & Homestay.',
};

export default async function HomePage() {
  let initialData = null;
  let initialError = '';

  try {
    initialData = await getPublicHotelOverview();
  } catch (err) {
    initialError = err?.message || 'Informasi hotel belum dapat dimuat saat ini. Silakan coba beberapa saat lagi.';
  }

  return <GuestLandingClient initialData={initialData} initialError={initialError} />;
}
