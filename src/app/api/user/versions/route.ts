import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import {
  addUserVersion,
  deleteUserVersion,
  listUserVersions,
  updateUserVersion,
} from "@/lib/server/user-versions";
import {
  addVersionSchema,
  deleteVersionSchema,
  updateVersionSchema,
} from "@/lib/validation/schemas";

export const GET = apiHandler({ auth: "user" }, async ({ auth }) => {
  const versions = await listUserVersions(auth.uid, auth.email);
  return NextResponse.json(
    { versions },
    { headers: { "Cache-Control": "no-store" } },
  );
});

export const POST = apiHandler(
  { auth: "user", schema: addVersionSchema },
  async ({ auth, body }) => {
    const { id, name } = body;
    await addUserVersion(auth.uid, { id, name });
    const versions = await listUserVersions(auth.uid, auth.email);
    return NextResponse.json({ versions }, { status: 201 });
  },
);

export const PATCH = apiHandler(
  { auth: "user", schema: updateVersionSchema },
  async ({ auth, body }) => {
    const { id, name } = body;
    await updateUserVersion(auth.uid, id, { name });
    const versions = await listUserVersions(auth.uid, auth.email);
    return NextResponse.json({ versions });
  },
);

export const DELETE = apiHandler(
  { auth: "user", schema: deleteVersionSchema },
  async ({ auth, body }) => {
    const { id } = body;
    await deleteUserVersion(auth.uid, id);
    const versions = await listUserVersions(auth.uid, auth.email);
    return NextResponse.json({ versions });
  },
);
