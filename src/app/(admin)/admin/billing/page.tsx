import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Billing & Invoices — Admin' };
export default function AdminBillingPage() { return <ClientRouteLoader<{ invoices?: any[]; usage?: any[] }> path="/api/admin/billing/invoices" title="Billing & Invoices" view="billing" />; }
