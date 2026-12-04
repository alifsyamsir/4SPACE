import GuestLandingClient from '@/components/guest/GuestLandingClient';
import { getPublicHotelOverview } from '@/lib/services/publicHotel';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: '4SPACE — Informasi Hotel, Kamar Tersedia & Tamu Aktif',
  description:
    'Portal informasi publik (Guest) 4SPACE Hotel & Homestay untuk melihat profil hotel, daftar tipe kamar, kamar tersedia, dan tamu aktif secara realtime.',
};

export default async function HomePage() {
  let initialData = null;
  let initialError = '';

  try {
    initialData = await getPublicHotelOverview();
  } catch (err) {
    initialError = err?.message || 'Tidak dapat memuat data hotel saat ini.';
  }

  return <GuestLandingClient initialData={initialData} initialError={initialError} />;
}
