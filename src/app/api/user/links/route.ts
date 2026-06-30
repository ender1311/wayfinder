import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { createUserLink, listUserLinks } from "@/lib/server/user-links";
import { savedLinkCreateInputSchema } from "@/lib/validation/saved-link";
import type { z } from "zod";

type SavedLinkCreateInput = z.infer<typeof savedLinkCreateInputSchema>;

export const GET = apiHandler({ auth: "user" }, async ({ auth }) => {
  const links = await listUserLinks(auth.uid);
  return NextResponse.json(
    { links },
    { headers: { "Cache-Control": "no-store" } },
  );
});

export const POST = apiHandler(
  { auth: "user", schema: savedLinkCreateInputSchema },
  async ({ auth, body }: { auth: { uid: string; email: string }; body: SavedLinkCreateInput }) => {
    const id = await createUserLink(auth.uid, {
      branchUrl: body.branchUrl,
      branchLinkId: body.branchLinkId ?? null,
      fallbackUrl: body.fallbackUrl,
      campaign: body.campaign,
      channel: body.channel,
      feature: body.feature,
      tags: body.tags,
      data: body.data,
      source: body.source,
      title: body.title,
    });

    const links = await listUserLinks(auth.uid);
    return NextResponse.json({ id, links }, { status: 201 });
  },
);
