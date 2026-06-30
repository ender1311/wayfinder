import { createTRPCRouter } from "@/lib/trpc/server";
import { userLinksRouter } from "@/lib/trpc/routers/user-links";

export const appRouter = createTRPCRouter({
  user: createTRPCRouter({
    links: userLinksRouter,
  }),
});

export type AppRouter = typeof appRouter;
