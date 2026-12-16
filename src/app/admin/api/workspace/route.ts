import { loadWorkspace } from "@/server/admin/queries";
import { adminRequest, safeError } from "@/server/identity/http";
export async function GET(request: Request) {
  try {
    await adminRequest(request);
    const url = new URL(request.url);
    const data = await loadWorkspace(
      request.headers,
      url.searchParams.get("screen") ?? "home",
      Object.fromEntries(
        [...url.searchParams].filter(([key]) => key !== "screen"),
      ),
    );
    return Response.json(data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return safeError(error);
  }
}
