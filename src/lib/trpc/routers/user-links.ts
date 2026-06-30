import { createUserLink, listUserLinks } from "@/lib/server/user-links";
import { createTRPCRouter, adminProcedure } from "@/lib/trpc/server";
import { savedLinkCreateInputSchema } from "@/lib/validation/saved-link";

export const userLinksRouter = createTRPCRouter({
  list: adminProcedure.query(async ({ ctx }) => {
    const links = await listUserLinks(ctx.user.uid);
    return { links };
  }),

  create: adminProcedure
    .input(savedLinkCreateInputSchema)
    .mutation(async ({ ctx, input }) => {
      const id = await createUserLink(ctx.user.uid, {
        branchUrl: input.branchUrl,
        branchLinkId: input.branchLinkId ?? null,
        fallbackUrl: input.fallbackUrl,
        campaign: input.campaign,
        channel: input.channel,
        feature: input.feature,
        tags: input.tags,
        data: input.data,
        source: input.source,
        title: input.title,
      });

      const links = await listUserLinks(ctx.user.uid);

      return { id, links };
    }),
});
