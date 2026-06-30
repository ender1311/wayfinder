import Navigation from '@/components/Navigation';
import { requireAdminUser } from '@/lib/server/require-admin-user';

export default async function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminUser();

  return (
    <div className="min-h-screen">
      <Navigation user={user} />
      <main className="yv-shell yv-page">{children}</main>
    </div>
  );
}
