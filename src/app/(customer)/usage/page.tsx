import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Usage & Hours' };
export default function UsagePage() { return <ClientRouteLoader path="/api/billing/estimate" title="Usage & Hours" description="Hourly compute utilization and backup tracking for the current billing cycle." view="usage" />; }
