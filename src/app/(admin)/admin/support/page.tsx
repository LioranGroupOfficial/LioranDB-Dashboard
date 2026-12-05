import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Support Queue' };
export default function AdminSupportPage() { return <ClientRouteLoader path="/api/admin/support" title="Support Queue" view="support-list" />; }
