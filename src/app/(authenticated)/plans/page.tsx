import PlansPageClient from "@/components/pages/PlansPageClient";
import { LANGUAGE_SETS } from "@/lib/data/language-sets";
import { listMasterCollections } from "@/lib/server/master-collections";
import { requireAdminUser } from "@/lib/server/require-admin-user";
import { listUserCollections } from "@/lib/server/user-collections";
import { getLanguageTagsCached } from "@/lib/services/youversion-api";

export default async function PlansPage() {
  const user = await requireAdminUser();
  const [initialUserCollections, initialMasterCollections, languageTags] =
    await Promise.all([
      listUserCollections(user.uid),
      listMasterCollections(),
      getLanguageTagsCached(),
    ]);

  return (
    <PlansPageClient
      user={user}
      initialLanguageData={{
        language_tags: languageTags,
        language_sets: LANGUAGE_SETS,
      }}
      initialMasterCollections={initialMasterCollections}
      initialUserCollections={initialUserCollections}
    />
  );
}
