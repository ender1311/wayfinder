import AudioBiblePageClient from '@/components/pages/AudioBiblePageClient';
import { requireAdminUser } from '@/lib/server/require-admin-user';

export default async function AudioBiblePage() {
  await requireAdminUser();
  return <AudioBiblePageClient />;
}
