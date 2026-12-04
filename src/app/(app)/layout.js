import RouteGuard from '@/components/auth/RouteGuard';
import SidebarLayout from '@/components/layout/SidebarLayout';

export default function AppShellLayout({ children }) {
  return (
    <RouteGuard allowedRoles={['admin', 'resepsionis']}>
      <SidebarLayout>{children}</SidebarLayout>
    </RouteGuard>
  );
}
