import PrayerBuilderPageClient from "@/components/pages/PrayerBuilderPageClient";
import { requireAdminUser } from "@/lib/server/require-admin-user";

export default async function PrayerBuilderPage() {
  const user = await requireAdminUser();

  return <PrayerBuilderPageClient user={user} />;
}
