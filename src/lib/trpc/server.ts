import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { auth, isAllowedGoogleDomain } from "@/lib/auth";

export async function createTRPCContext() {
  const session = await auth();

  return { session };
}

type TRPCContext = Awaited<ReturnType<typeof createTRPCContext>>;

const t = initTRPC.context<TRPCContext>().create({
  transformer: superjson,
});

const adminMiddleware = t.middleware(({ ctx, next }) => {
  const uid = ctx.session?.user?.id;
  const email = ctx.session?.user?.email?.toLowerCase();

  if (!uid || !email) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Missing authentication session.",
    });
  }

  if (!isAllowedGoogleDomain(email)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Unauthorized: Only YouVersion email addresses are allowed.",
    });
  }

  return next({
    ctx: {
      ...ctx,
      user: {
        uid,
        email,
      },
    },
  });
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;
export const adminProcedure = t.procedure.use(adminMiddleware);
