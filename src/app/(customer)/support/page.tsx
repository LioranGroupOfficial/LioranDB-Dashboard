import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Developer Support' };
export default function SupportPage() { return <ClientRouteLoader path="/api/customer/tickets" title="Developer Support" description="Open technical assistance tickets and review your support history." view="support-list" />; }
