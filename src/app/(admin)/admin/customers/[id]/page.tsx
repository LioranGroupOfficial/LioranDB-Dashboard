import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Customer Details' };
export default async function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <ClientRouteLoader path={`/api/admin/customers/${encodeURIComponent(id)}`} title="Customer Details" view="customer-detail" />; }
