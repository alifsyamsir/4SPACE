import { DM_Sans } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata = {
  title: "4SPACE Hotel & Homestay | Reservasi & Layanan Menginap",
  description: "Temukan ketenangan dan kenyamanan menginap di 4SPACE Hotel & Homestay. Pesan kamar dengan mudah dan nikmati layanan ramah sepanjang perjalanan Anda.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className={`${dmSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#F2EEE4] font-sans text-[#1C2622] flex flex-col">
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
