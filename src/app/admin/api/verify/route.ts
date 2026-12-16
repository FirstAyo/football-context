import { z } from "zod";
import { getAuth } from "@/server/identity/auth";
import { adminRequest, readBody, safeError } from "@/server/identity/http";
export async function POST(request: Request) {
  try {
    await adminRequest(request);
    const { token } = z
      .object({ token: z.string().min(20).max(4096) })
      .strict()
      .parse(await readBody(request));
    await getAuth().api.verifyEmail({ query: { token } });
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return safeError(error);
  }
}
