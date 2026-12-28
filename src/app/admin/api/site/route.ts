import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { settingsSchema } from "@/lib/publication";
import { adminRequest, readBody, safeError } from "@/server/identity/http";
import { requireMutation } from "@/server/identity/guards";
import { audit } from "@/server/identity/schema";
import { publicationSettings as settings } from "@/server/editorial/schema";
import { editorialDb } from "@/server/editorial/db";

export async function POST(request: Request) {
  try {
    await adminRequest(request);
    const actor = await requireMutation(request.headers, "owners.manage");
    const { version, config } = z
      .object({
        version: z.number().int().nonnegative(),
        config: settingsSchema,
      })
      .strict()
      .parse(await readBody(request, 320000));
    const saved = await editorialDb.transaction(async (tx) => {
      const values = { version: version + 1, config, updatedAt: new Date() };
      const rows =
        version === 0
          ? await tx
              .insert(settings)
              .values({ ...values, key: "public" })
              .onConflictDoNothing()
              .returning({ version: settings.version })
          : await tx
              .update(settings)
              .set(values)
              .where(
                and(eq(settings.key, "public"), eq(settings.version, version)),
              )
              .returning({ version: settings.version });
      if (!rows.length) return false;
      await tx
        .insert(audit)
        .values({
          id: crypto.randomUUID(),
          actorId: actor.user.id,
          event: "site.updated",
          metadata: { version: values.version },
        });
      return true;
    });
    return Response.json(
      { ok: saved },
      { status: saved ? 200 : 409, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return safeError(error);
  }
}
