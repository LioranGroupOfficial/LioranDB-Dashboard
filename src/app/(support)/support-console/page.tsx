import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Developer Support Console' };
export default function SupportConsolePage() { return <ClientRouteLoader<any> path="/api/admin/support" title="Developer Support Console" />; }
