import CustomQrPageClient from '@/components/pages/CustomQrPageClient';
import { requireAdminUser } from '@/lib/server/require-admin-user';

export default async function CustomQrPage() {
  await requireAdminUser();
  return <CustomQrPageClient />;
}
