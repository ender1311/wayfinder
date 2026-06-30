import { NextResponse } from "next/server";
import { apiHandler } from "@/lib/server/api-handler";
import { processPlansForSet } from "@/lib/services/youversion-api";
import { adminProcessPlansSchema } from "@/lib/validation/schemas";

export const POST = apiHandler(
  { auth: "admin", schema: adminProcessPlansSchema },
  async ({ body }) => {
    const { set_id, target_langs, plan_limit, plan_array_limit } = body;

    const result = await processPlansForSet(
      set_id,
      target_langs,
      plan_limit,
      plan_array_limit,
    );
    return NextResponse.json(result);
  },
);
