import { revalidatePath } from "next/cache";

export function revalidatePlanCollectionRoutes(
  planId: string,
  setId: string,
) {
  revalidatePath(`/api/braze/plans/${planId}/sets/${setId}`);
  revalidatePath(`/api/plans/${planId}/sets/${setId}`);
  revalidatePath(`/api/braze/plans/${planId}/collections`);
  revalidatePath(`/api/plans/${planId}/collections`);
}
