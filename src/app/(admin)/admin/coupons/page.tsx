import ClientRouteLoader from '@/components/auth/ClientRouteLoader';
export const metadata = { title: 'Coupons — Admin' };
export default function AdminCouponsPage() { return <ClientRouteLoader<{ coupons?: any[] }> path="/api/admin/coupons" title="Coupon Management" view="coupons" />; }
