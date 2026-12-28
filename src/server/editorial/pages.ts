import "server-only";
import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { AccessError } from "../identity/guards";
import { getEditorialActor } from "./policy";
import { identityConfig, adminPath } from "../../lib/identity-config";
export async function editorialPageContext(screen: string, detailId?: string) {
  const incoming = new Headers(await headers());
  try {
    const actor = await getEditorialActor(incoming);
    return {
      incoming,
      config: identityConfig(),
      actor,
      shell: {
        screen,
        detailId,
        profile: {
          id: actor.user.id,
          name: actor.user.name,
          email: actor.user.email,
          roles: actor.roles.map((r) => r.name),
          mfa: actor.user.twoFactorEnabled,
          verified: actor.user.emailVerified,
          createdAt: actor.user.createdAt.toISOString(),
        },
        permissions: [...actor.permissions],
      },
    };
  } catch (error) {
    return editorialPageError(error);
  }
}
export function editorialPageError(error: unknown): never {
  if (error instanceof AccessError) {
    if (error.code === "mfa-enroll") redirect(adminPath("/mfa"));
    if (error.code === "mfa") redirect(adminPath("/mfa-verify"));
    if (error.status === 401) redirect(adminPath("/login") + "?reason=session");
    redirect(adminPath("/access-denied"));
  }
  if (error instanceof Error && "status" in error && error.status === 404)
    notFound();
  if (error instanceof Error && "status" in error && error.status === 403)
    redirect(adminPath("/access-denied"));
  throw new Error(
    "Editorial workspace unavailable. Check your filters or try again.",
  );
}
export type EditorialPageContext = Awaited<
  ReturnType<typeof editorialPageContext>
>;
