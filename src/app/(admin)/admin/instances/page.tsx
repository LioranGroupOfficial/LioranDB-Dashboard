import Link from 'next/link';

export default function AdminInstancesPage() { return <div className="card p-6 text-sm">Instances are managed from <Link className="underline" href="/admin/databases">Managed Databases</Link>.</div>; }
