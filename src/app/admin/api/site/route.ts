import { z } from "zod";
import { websiteCommand } from "@/lib/website";
import { adminRequest, readBody, safeError } from "@/server/identity/http";
import { requireStaff } from "@/server/identity/guards";
import { EditorialError } from "@/server/editorial/policy";
import { performWebsiteCommand } from "@/server/website";
import { websiteReferences } from "@/server/website-targets";

const headers = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex, nofollow",
};
export async function POST(request: Request) {
  try {
    await adminRequest(request);
    const input = websiteCommand.parse(await readBody(request, 120_000));
    return Response.json(await performWebsiteCommand(request.headers, input), {
      headers,
    });
  } catch (error) {
    if (error instanceof EditorialError)
      return Response.json(
        { error: error.message, code: error.code },
        { status: error.status, headers },
      );
    if (error instanceof z.ZodError)
      return Response.json(
        {
          error: "Review the invalid website fields.",
          issues: error.issues
            .slice(0, 10)
            .map((item) => item.path.join(".") + ": " + item.message),
        },
        { status: 400, headers },
      );
    return safeError(error);
  }
}
export async function GET(request: Request) {
  try {
    await adminRequest(request, 60);
    await requireStaff(request.headers, "owners.manage");
    const params = new URL(request.url).searchParams;
    const kind = z
      .enum([
        "article",
        "guide",
        "topic",
        "series",
        "team",
        "competition",
        "asset",
      ])
      .parse(params.get("kind"));
    const q = z
      .string()
      .trim()
      .max(100)
      .parse(params.get("q") ?? "");
    const page = z.coerce
      .number()
      .int()
      .min(1)
      .max(100)
      .parse(params.get("page") ?? 1);
    const ids = z.array(z.uuid()).max(60).parse(params.getAll("id"));
    const rows = await websiteReferences(
      kind,
      ids.length ? { ids } : { q, page },
    );
    return Response.json(
      {
        items: ids.length ? rows : rows.slice(0, 20),
        more: !ids.length && rows.length > 20,
      },
      { headers },
    );
  } catch (error) {
    return safeError(error);
  }
}
