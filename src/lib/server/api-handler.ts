import { NextRequest, NextResponse } from "next/server";
import type { ZodType } from "zod";
import { ApiError } from "@/lib/server/api-auth";
import { BranchApiError } from "@/lib/server/branch-service";

type AuthMode = "user" | "admin" | "api-key" | "none";

interface HandlerContext<TBody = unknown> {
  req: NextRequest;
  params: Record<string, string>;
  auth: { uid: string; email: string };
  body: TBody;
}

interface HandlerConfig<TBody = unknown> {
  auth?: AuthMode;
  schema?: ZodType<TBody>;
}

/**
 * Wrap a Next.js API route handler with auth verification, body parsing,
 * and centralised error handling.
 *
 * Usage:
 * ```ts
 * export const GET = apiHandler({ auth: 'user' }, async ({ auth }) => {
 *   const items = await listItems(auth.uid);
 *   return NextResponse.json({ items });
 * });
 * ```
 */
export function apiHandler<TBody = unknown>(
  config: HandlerConfig<TBody>,
  handler: (ctx: HandlerContext<TBody>) => Promise<NextResponse> | NextResponse,
): (
  req: NextRequest,
  context: { params: Promise<Record<string, string>> },
) => Promise<NextResponse> {
  const authMode: AuthMode = config.auth ?? "none";

  return async (
    req: NextRequest,
    context: { params: Promise<Record<string, string>> },
  ): Promise<NextResponse> => {
    try {
      // 1. Await async params (Next.js 16 pattern)
      const params = context?.params ? await context.params : {};

      // 2. Auth verification
      let auth: { uid: string; email: string } = { uid: "", email: "" };

      if (authMode === "user") {
        const { getSessionUser } = await import("@/lib/server/admin-auth");
        auth = await getSessionUser();
      } else if (authMode === "admin") {
        const { verifyAdminAuth } = await import("@/lib/server/admin-auth");
        auth = await verifyAdminAuth();
      } else if (authMode === "api-key") {
        const { verifyApiKey } = await import("@/lib/server/api-auth");
        verifyApiKey(req);
      }

      // 3. Parse and validate JSON body if schema provided
      let body: TBody = undefined as TBody;
      if (config.schema) {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          throw new ApiError(400, "Invalid JSON body");
        }

        const result = config.schema.safeParse(raw);
        if (!result.success) {
          throw new ApiError(
            400,
            result.error.issues[0]?.message ?? "Invalid request body",
          );
        }
        body = result.data;
      }

      // 4. Call the handler
      return await handler({ req, params, auth, body });
    } catch (error: unknown) {
      // 5. Centralised error handling
      if (error instanceof ApiError) {
        return NextResponse.json(
          { error: error.message },
          { status: error.status },
        );
      }

      if (error instanceof BranchApiError) {
        return NextResponse.json(
          { error: error.message },
          { status: error.status },
        );
      }

      console.error("[api-handler] unhandled error", { error });
      return NextResponse.json(
        { error: "Internal server error" },
        { status: 500 },
      );
    }
  };
}
