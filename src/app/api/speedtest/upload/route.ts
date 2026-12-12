import { NextResponse } from "next/server";

export const runtime = "edge";
export const dynamic = "force-dynamic";

/** Maximum accepted chunk size per POST: 1 MiB (safely under Vercel's 4.5 MB body limit). */
const MAX_UPLOAD_BYTES = 1024 * 1024;

const HEADERS = {
    "Cache-Control": "no-store, no-transform",
} as const;

export async function POST(request: Request) {
    const region = process.env.VERCEL_REGION ?? "local";

    const contentLengthHeader = request.headers.get("content-length");
    if (contentLengthHeader !== null) {
        const declared = Number(contentLengthHeader);
        if (Number.isFinite(declared) && declared > MAX_UPLOAD_BYTES) {
            return NextResponse.json(
                { ok: false, error: "Payload exceeds 1 MB limit" },
                { status: 413, headers: HEADERS }
            );
        }
    }

    let received = 0;

    if (request.body) {
        const reader = request.body.getReader();
        try {
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value) {
                    received += value.byteLength;
                    if (received > MAX_UPLOAD_BYTES) {
                        await reader.cancel().catch(() => {});
                        return NextResponse.json(
                            { ok: false, error: "Payload exceeds 1 MB limit" },
                            { status: 413, headers: HEADERS }
                        );
                    }
                }
            }
        } finally {
            reader.releaseLock();
        }
    } else {
        const buf = await request.arrayBuffer();
        received = buf.byteLength;
        if (received > MAX_UPLOAD_BYTES) {
            return NextResponse.json(
                { ok: false, error: "Payload exceeds 1 MB limit" },
                { status: 413, headers: HEADERS }
            );
        }
    }

    return NextResponse.json(
        {
            ok: true,
            received,
            region,
        },
        {
            status: 200,
            headers: HEADERS,
        }
    );
}
