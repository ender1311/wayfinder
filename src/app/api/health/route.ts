import { NextResponse } from "next/server";

import { getSql } from "@/lib/server/postgres";

export async function GET() {
  try {
    const sql = getSql();
    await sql`SELECT 1`;
    return NextResponse.json({ status: "ok", db: "ok" });
  } catch (error) {
    console.error("[health] postgres ping failed", { error });
    return NextResponse.json(
      { status: "degraded", db: "error" },
      { status: 503 },
    );
  }
}
