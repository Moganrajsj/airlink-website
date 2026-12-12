import { NextResponse } from "next/server";

export const runtime = "edge";
export const dynamic = "force-dynamic";

const HEADERS = {
    "Cache-Control": "no-store, no-transform",
} as const;

export async function GET() {
    const region = process.env.VERCEL_REGION ?? "local";
    return NextResponse.json(
        {
            ok: true,
            region,
            ts: Date.now(),
        },
        {
            status: 200,
            headers: HEADERS,
        }
    );
}
