import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Managed Databases — Admin Control Plane' };
export default function AdminDatabasesPage() { return <ClientRouteLoader<{ databases?: any[] }> path="/api/admin/databases" title="Managed Databases" view="databases" />; }
