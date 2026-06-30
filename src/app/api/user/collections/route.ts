import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import {
  addUserCollection,
  deleteUserCollection,
  listUserCollections,
  updateUserCollection,
} from "@/lib/server/user-collections";
import {
  addCollectionSchema,
  deleteCollectionSchema,
  updateCollectionSchema,
} from "@/lib/validation/schemas";

export const GET = apiHandler({ auth: "user" }, async ({ auth }) => {
  const collections = await listUserCollections(auth.uid);
  return NextResponse.json(
    { collections },
    { headers: { "Cache-Control": "no-store" } },
  );
});

export const POST = apiHandler(
  { auth: "user", schema: addCollectionSchema },
  async ({ auth, body }) => {
    const { id, title, slug } = body;
    await addUserCollection(auth.uid, { id, title, slug });
    const collections = await listUserCollections(auth.uid);
    return NextResponse.json({ collections }, { status: 201 });
  },
);

export const PATCH = apiHandler(
  { auth: "user", schema: updateCollectionSchema },
  async ({ auth, body }) => {
    const { id, title } = body;
    await updateUserCollection(auth.uid, id, { title });
    const collections = await listUserCollections(auth.uid);
    return NextResponse.json({ collections });
  },
);

export const DELETE = apiHandler(
  { auth: "user", schema: deleteCollectionSchema },
  async ({ auth, body }) => {
    const { id } = body;
    await deleteUserCollection(auth.uid, id);
    const collections = await listUserCollections(auth.uid);
    return NextResponse.json({ collections });
  },
);
