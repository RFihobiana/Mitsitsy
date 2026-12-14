import { createToken } from "../../../../lib/feedback-token";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json(
      { token: createToken() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ ok: false }, { status: 500 });
  }
}
