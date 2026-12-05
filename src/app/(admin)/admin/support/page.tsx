import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Support Queue' };
export default function AdminSupportPage() { return <ClientRouteLoader<any> path="/api/admin/support" title="Support Queue" />; }
