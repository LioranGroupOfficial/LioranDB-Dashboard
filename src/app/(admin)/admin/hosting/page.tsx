import { requireApiSession } from '@/lib/api/session';
import { apiServerFetch } from '@/lib/api/server';
import AdminHostingClient, { AdminHostingNodeItem } from './AdminHostingClient';

export const metadata = { title: 'Database Hosting Nodes — Admin' };

export default async function AdminHostingPage() {
  await requireApiSession(['admin']);
  const { nodes = [] } = await apiServerFetch<{ nodes?: AdminHostingNodeItem[] }>('/api/admin/hosting');
  return <AdminHostingClient initialNodes={nodes} />;
}
