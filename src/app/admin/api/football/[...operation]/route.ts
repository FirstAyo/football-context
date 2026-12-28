import { z } from "zod";
import { adminRequest, readBody, safeError } from "@/server/identity/http";
import { safeEditorialError } from "@/server/editorial/policy";
import {
  footballDirectory,
  entityDetail,
  saveHub,
  saveSeason,
  saveFixture,
  archiveEntity,
  resourceKinds,
} from "@/server/football/entities";
import {
  footballSuggestions,
  sectionOptions,
  placementPreview,
  aliasHistory,
} from "@/server/football/queries";
import {
  saveSections,
  savePrimary,
  saveFeatured,
  saveAlias,
  curationDetails,
} from "@/server/football/curation";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Context = { params: Promise<{ operation: string[] }> };
const json = (value: unknown) =>
  Response.json(value, { headers: { "Cache-Control": "no-store" } });
export async function GET(request: Request, context: Context) {
  try {
    await adminRequest(request, 120);
    const parts = (await context.params).operation;
    const query = Object.fromEntries(new URL(request.url).searchParams);
    if (parts[0] === "suggestions" && parts.length === 1)
      return json(await footballSuggestions(request.headers, query));
    if (parts[0] === "section-options" && parts.length === 1)
      return json(
        await sectionOptions(request.headers, {
          categoryId: query.categoryId,
          ids: query.ids?.split(",").filter(Boolean) ?? [],
        }),
      );
    if (parts[0] === "curation" && parts.length === 2)
      return json(
        await curationDetails(
          request.headers,
          query.kind === "fixture"
            ? { fixtureId: parts[1] }
            : { hubId: parts[1] },
        ),
      );
    if (parts[0] === "alias-history" && parts.length === 2)
      return json(
        await aliasHistory(request.headers, parts[1], Number(query.page ?? 1)),
      );
    const resource = z.enum(resourceKinds).parse(parts[0]);
    if (parts.length === 1)
      return json(await footballDirectory(request.headers, resource, query));
    if (parts.length === 2)
      return json(await entityDetail(request.headers, resource, parts[1]));
    return new Response(null, { status: 404 });
  } catch (error) {
    return safeEditorialError(error) ?? safeError(error);
  }
}
export async function POST(request: Request, context: Context) {
  try {
    await adminRequest(request, 30);
    const parts = (await context.params).operation;
    if (parts.length !== 1) return new Response(null, { status: 404 });
    const body = await readBody(
      request,
      parts[0] === "preview" ? 524288 : 32768,
    );
    switch (parts[0]) {
      case "hub-save":
        return json(await saveHub(request.headers, body));
      case "season-save":
        return json(await saveSeason(request.headers, body));
      case "fixture-save":
        return json(await saveFixture(request.headers, body));
      case "entity-action":
        return json(await archiveEntity(request.headers, body));
      case "sections":
        return json(await saveSections(request.headers, body));
      case "primary":
        return json(await savePrimary(request.headers, body));
      case "featured":
        return json(await saveFeatured(request.headers, body));
      case "alias":
        return json(await saveAlias(request.headers, body));
      case "preview":
        return json(await placementPreview(request.headers, body));
      default:
        return new Response(null, { status: 404 });
    }
  } catch (error) {
    return safeEditorialError(error) ?? safeError(error);
  }
}
export function OPTIONS() {
  return new Response(null, { status: 403 });
}
