import { acceptInvitation } from "@/server/identity/staff";
import { adminRequest, readBody, safeError } from "@/server/identity/http";
export async function POST(request: Request) {
  try {
    await adminRequest(request);
    await acceptInvitation(await readBody(request));
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return safeError(error);
  }
}
