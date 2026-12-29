import { requireStaff } from "@/server/identity/guards";
import { publicImageResponse } from "@/server/editorial/public-media";
import { adminRequest, safeError } from "@/server/identity/http";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; file: string }> },
) {
  try {
    await adminRequest(request, 120);
    await requireStaff(request.headers, "owners.manage");
    const { id, file } = await params;
    if (file !== "thumb.webp" && file !== "display.webp")
      return new Response(null, {
        status: 404,
        headers: { "Cache-Control": "no-store" },
      });
    return publicImageResponse(id, file === "thumb.webp" ? "thumb" : "display");
  } catch (error) {
    return safeError(error);
  }
}
