import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Customers — Admin Control Plane' };
export default function AdminCustomersPage() { return <ClientRouteLoader<{ customers?: any[] }> path="/api/admin/customers" title="Customers" description="Customer accounts and verification status." view="customers" />; }
