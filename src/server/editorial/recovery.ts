import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { getEditorialActor, permit } from "./policy";
import { readArticle } from "./articles";
import { AccessError } from "../identity/guards";
export async function recoveryMaterial(headers: Headers, id: string | null) {
  const actor = await getEditorialActor(headers);
  if (id) {
    z.uuid().parse(id);
    const draft = await readArticle(headers, id);
    if (!draft.canEdit && !draft.canSeo)
      throw new AccessError(403, "permission");
  } else permit(actor, "articles.create");
  const secret = process.env.EDITORIAL_RECOVERY_SECRET;
  if (!secret || secret.length < 64)
    throw new Error("Draft recovery unavailable");
  const domain = `editorial-recovery:v1:${actor.user.id}:${actor.session.id}:${id ?? "new"}`;
  const key = createHmac("sha256", secret).update(domain).digest("base64");
  const scope = createHmac("sha256", secret)
    .update("scope:" + domain)
    .digest("hex");
  return {
    scope,
    key,
    expiresAt: new Date(
      Math.min(
        Date.now() + 12 * 3600000,
        new Date(actor.session.expiresAt).getTime(),
      ),
    ).toISOString(),
  };
}
