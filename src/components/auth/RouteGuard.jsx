'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers/AuthProvider';
import { useToast } from '@/components/ui/ToastProvider';

/**
 * Penjaga rute sisi client untuk memastikan sesi aktif dan memeriksa role (RBAC).
 */
export default function RouteGuard({ allowedRoles, children }) {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const deniedNotifiedRef = useRef(false);

  const isRoleAllowed = !allowedRoles || (user && allowedRoles.includes(user.role));

  useEffect(() => {
    if (isLoading) return;

    if (!user) {
      const target = pathname && pathname !== '/login' ? `?redirect=${encodeURIComponent(pathname)}` : '';
      router.replace(`/login${target}`);
      return;
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
      if (!deniedNotifiedRef.current) {
        deniedNotifiedRef.current = true;
        toast.error('Halaman ini tidak tersedia untuk peran akun Anda.');
      }
      router.replace(user.role === 'tamu' ? '/portal-tamu' : '/dashboard');
    }
  }, [isLoading, user, allowedRoles, pathname, router, toast]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-[#52615B]">
          <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#E5DEC9] border-t-[#1B5140]" />
          <p className="text-sm font-medium">Menyiapkan halaman Anda...</p>
        </div>
      </div>
    );
  }

  if (!user || !isRoleAllowed) {
    return null;
  }

  return children;
}
