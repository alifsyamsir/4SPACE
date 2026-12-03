import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { AuthProvider } from "@/components/providers/AuthProvider";

export const metadata = {
  title: "4SPACE — Sistem Reservasi Hotel & Homestay",
  description: "Aplikasi operasional internal pengelolaan tamu, kamar, reservasi, pembayaran, dan laporan 4SPACE.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="id" className="h-full antialiased">
      <body className="min-h-full bg-slate-50 font-sans text-slate-800 flex flex-col">
        <ToastProvider>
          <AuthProvider>{children}</AuthProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
