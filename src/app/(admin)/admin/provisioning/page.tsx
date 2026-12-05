import Link from 'next/link';

export default function AdminProvisioningPage() { return <div className="card p-6 text-sm">Provisioning is managed from <Link className="underline" href="/admin/databases">Managed Databases</Link>.</div>; }
