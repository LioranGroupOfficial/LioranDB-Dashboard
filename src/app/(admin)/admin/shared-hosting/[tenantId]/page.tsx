import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Shared Hosting Tenant' };
export default async function SharedHostingTenantPage({ params }: { params: Promise<{ tenantId: string }> }) { const { tenantId } = await params; return <ClientRouteLoader path={`/api/admin/shared-hosting/${encodeURIComponent(tenantId)}`} title="Shared Hosting Tenant" view="tenant-detail" />; }
