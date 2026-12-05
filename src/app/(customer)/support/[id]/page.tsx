import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Support Ticket' };
export default async function CustomerTicketPage({ params }: { params: Promise<{ id: string }> }) { const { id } = await params; return <ClientRouteLoader<any> path={`/api/customer/tickets/${encodeURIComponent(id)}`} title="Support Ticket" />; }
