import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Database Hosting Nodes — Admin' };
export default function AdminHostingPage() { return <ClientRouteLoader<{ nodes?: any[] }> path="/api/admin/hosting" title="Database Hosting Nodes" view="hosting" />; }
