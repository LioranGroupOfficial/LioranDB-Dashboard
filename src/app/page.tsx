import { redirect } from 'next/navigation';
import { getApiSession } from '@/lib/api/session';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const user = await getApiSession();

  if (!user) {
    redirect('/login');
  }

  if (!user.emailVerified) {
    redirect('/verify-email');
  }

  if (user.role === 'admin') {
    redirect('/admin');
  }

  if (user.role === 'support') {
    redirect('/support-console');
  }

  redirect('/dashboard');
}

