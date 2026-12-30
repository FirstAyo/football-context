import { z } from "zod";
import { adminRequest, readBody, safeError } from "@/server/identity/http";
import {
  safeEditorialError,
  getEditorialActor,
  permit,
  EditorialError,
} from "@/server/editorial/policy";
import {
  listArticles,
  readArticle,
  saveArticle,
  articleAction,
} from "@/server/editorial/articles";
import {
  editorialSuggestions,
  editorialLookups,
  listCollections,
  saveCollection,
  collectionAction,
  listAuthors,
  saveAuthor,
  authorAction,
  seriesMembers,
} from "@/server/editorial/collections";
import {
  listMedia,
  uploadMedia,
  updateMedia,
  mediaAction,
  retryRenditions,
  deliverMedia,
  folderAction,
} from "@/server/editorial/media";
import { mediaConfig, checkStorage } from "@/server/editorial/storage";
import { recoveryMaterial } from "@/server/editorial/recovery";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ operation: string[] }> };
const json = (body: unknown) =>
  Response.json(body, { headers: { "Cache-Control": "no-store" } });
async function boundedImage(request: Request) {
  const max = mediaConfig().maxBytes;
  if (Number(request.headers.get("content-length") ?? 0) > max)
    throw new EditorialError(
      413,
      "size",
      "Upload exceeds the configured limit",
    );
  const reader = request.body?.getReader();
  if (!reader) throw new Error("Image data required");
  let length = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > max) {
        await reader.cancel();
        throw new EditorialError(
          413,
          "size",
          "Upload exceeds the configured limit",
        );
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks);
}
export async function GET(request: Request, context: Context) {
  try {
    await adminRequest(request, 120);
    const route = (await context.params).operation;
    const query = Object.fromEntries(new URL(request.url).searchParams);
    if (route[0] === "lookups" && route.length === 1)
      return json(await editorialLookups(request.headers));
    if (route[0] === "suggestions" && route.length === 1)
      return json(await editorialSuggestions(request.headers, query));
    if (route[0] === "recovery" && route.length === 1)
      return json(
        await recoveryMaterial(request.headers, query.article || null),
      );
    if (route[0] === "articles" && route.length === 1)
      return json(await listArticles(request.headers, query));
    if (route[0] === "articles" && route.length === 2)
      return json(await readArticle(request.headers, route[1], query.revision));
    if (route[0] === "collections" && route.length === 2)
      return json(
        await listCollections(
          request.headers,
          z.enum(["category", "tag", "topic", "series"]).parse(route[1]),
          query,
        ),
      );
    if (route[0] === "series" && route[2] === "members" && route.length === 3)
      return json(await seriesMembers(request.headers, route[1]));
    if (route[0] === "authors" && route.length === 1)
      return json(await listAuthors(request.headers, query));
    if (route[0] === "media" && route.length === 1)
      return json(await listMedia(request.headers, query));
    if (route[0] === "media" && route[2] === "file" && route.length === 3) {
      const variant = z
        .enum(["display", "thumb", "master"])
        .parse(query.variant ?? "display");
      const image = await deliverMedia(request.headers, route[1], variant);
      return new Response(new Uint8Array(image), {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
          "Content-Disposition": `inline; filename="${z.uuid().parse(route[1])}.webp"`,
        },
      });
    }
    if (route[0] === "storage-health" && route.length === 1) {
      const actor = await getEditorialActor(request.headers);
      permit(actor, "media.manage");
      await checkStorage();
      return json({ storage: "available" });
    }
    throw new EditorialError(404, "missing", "Editorial endpoint unavailable");
  } catch (error) {
    return safeEditorialError(error) ?? safeError(error);
  }
}
export async function POST(request: Request, context: Context) {
  try {
    const route = (await context.params).operation;
    await adminRequest(
      request,
      route[0] === "upload" ? 10 : route[0] === "save" ? 60 : 20,
    );
    if (route[0] === "upload" && route.length === 1) {
      const actor = await getEditorialActor(request.headers);
      permit(actor, "media.upload");
      const bytes = await boundedImage(request);
      const fileName = decodeURIComponent(
        request.headers.get("x-file-name") ?? "image",
      ).slice(0, 240);
      return json(
        await uploadMedia(
          request.headers,
          bytes,
          fileName,
          new URL(request.url).searchParams.get("folder") || null,
        ),
      );
    }
    const body = await readBody(request, route[0] === "save" ? 524288 : 32768);
    if (route[0] === "save" && route.length === 1) {
      const input = z
        .object({
          id: z.uuid().nullable(),
          version: z.number().int().positive().nullable(),
          reason: z.enum(["manual", "autosave"]).default("manual"),
          mutationId: z.uuid(),
          article: z.unknown(),
        })
        .strict()
        .parse(body);
      return json(
        await saveArticle(
          request.headers,
          input.id,
          input.article,
          input.version,
          input.reason,
          input.mutationId,
        ),
      );
    }
    if (route[0] === "article-actions" && route.length === 1)
      return json(await articleAction(request.headers, body));
    if (route[0] === "collection-save" && route.length === 1) {
      const input = z
        .object({ id: z.uuid().nullable(), data: z.unknown() })
        .strict()
        .parse(body);
      return json(await saveCollection(request.headers, input.id, input.data));
    }
    if (route[0] === "collection-actions" && route.length === 1)
      return json(await collectionAction(request.headers, body));
    if (route[0] === "author-save" && route.length === 1) {
      const input = z
        .object({ id: z.uuid().nullable(), data: z.unknown() })
        .strict()
        .parse(body);
      return json(await saveAuthor(request.headers, input.id, input.data));
    }
    if (route[0] === "author-actions" && route.length === 1)
      return json(await authorAction(request.headers, body));
    if (route[0] === "media-save" && route.length === 1) {
      const input = z
        .object({ id: z.uuid(), data: z.unknown() })
        .strict()
        .parse(body);
      return json(await updateMedia(request.headers, input.id, input.data));
    }
    if (route[0] === "media-variants" && route.length === 1) {
      const input = z.object({ id: z.uuid(), expected: z.iso.datetime().nullable() }).strict().parse(body);
      return json(await retryRenditions(request.headers, input.id, input.expected));
    }
    if (route[0] === "media-actions" && route.length === 1) {
      const input = z
        .object({
          id: z.uuid(),
          action: z.enum(["archive", "restore", "delete", "cleanup"]),
        })
        .strict()
        .parse(body);
      return json(await mediaAction(request.headers, input.id, input.action));
    }
    if (route[0] === "folder-actions" && route.length === 1)
      return json(await folderAction(request.headers, body));
    throw new EditorialError(404, "missing", "Editorial endpoint unavailable");
  } catch (error) {
    return safeEditorialError(error) ?? safeError(error);
  }
}
export function OPTIONS() {
  return new Response(null, { status: 403 });
}
