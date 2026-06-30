import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { touchMasterCollection, listMasterCollections } from "@/lib/server/master-collections";
import type { CollectionCategory } from "@/lib/data/collections";
import { addMasterCollectionSchema } from "@/lib/validation/schemas";

export const GET = apiHandler({ auth: "admin" }, async () => {
  const collections = await listMasterCollections();
  return NextResponse.json(
    { collections },
    { headers: { "Cache-Control": "no-store" } },
  );
});

// Touch endpoint: upserts last_accessed_at and returns only the single touched
// row. Callers update their local state optimistically instead of re-fetching
// the full list — avoids the INSERT + SELECT-500 double-query on every load.
export const POST = apiHandler(
  { auth: "admin", schema: addMasterCollectionSchema },
  async ({ body }) => {
    const collection = await touchMasterCollection({
      id: body.id,
      slug: body.slug,
      title: body.title,
      category: body.category as CollectionCategory,
    });

    return NextResponse.json({ collection }, { status: 201 });
  },
);
