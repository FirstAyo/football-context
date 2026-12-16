import { requireStaff } from "@/server/identity/guards";
import { adminRequest, safeError } from "@/server/identity/http";
export async function GET(request: Request) {
  try {
    await adminRequest(request);
    const current = await requireStaff(request.headers);
    return Response.json(
      {
        name: current.user.name,
        email: current.user.email,
        roles: current.roles.map((r) => r.name),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return safeError(error);
  }
}
