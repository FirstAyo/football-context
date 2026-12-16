import { adminRequest, readBody, safeError } from "@/server/identity/http";
import { manageAccount } from "@/server/admin/account";
export async function POST(request: Request) {
  try {
    await adminRequest(request);
    await manageAccount(request.headers, await readBody(request));
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return safeError(error);
  }
}
