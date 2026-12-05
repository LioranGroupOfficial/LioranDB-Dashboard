import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Database Details' };
export default async function AdminDatabaseDetailPage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <ClientRouteLoader path={`/api/admin/databases/${encodeURIComponent(id)}`} title="Database Details" view="database-detail" />; }
