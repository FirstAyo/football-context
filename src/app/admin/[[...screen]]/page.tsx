import { headers } from "next/headers";
import { redirect, notFound } from "next/navigation";
import { identityConfig, adminPath } from "@/lib/identity-config";
import { requireStaff, AccessError } from "@/server/identity/guards";
import { AuthScreen } from "@/components/identity/auth-screen";
import { classifyRequest } from "@/server/host-policy";
import { loadWorkspace } from "@/server/admin/queries";
import { Workspace } from "@/components/admin/workspace";
import { workspacePermissions } from "@/lib/admin-navigation";

export const dynamic = "force-dynamic";
export default async function StaffPage({
  params,
  searchParams,
}: {
  params: Promise<{ screen?: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const route = (await params).screen ?? [];
  if (route.length > 2 || (route.length === 2 && route[0] !== "staff"))
    notFound();
  const screen = route[0] ?? "home";
  const publicPages = [
    "login",
    "forgot-password",
    "reset-password",
    "verify-email",
    "accept-invitation",
    "mfa-verify",
    "unauthorized",
    "access-denied",
    "expired-session",
    "invalid-invitation",
  ];
  if (
    !publicPages.includes(screen) &&
    !workspacePermissions[screen] &&
    screen !== "mfa"
  )
    notFound();
  const config = identityConfig();
  let profile: { name: string; email: string; roles: string[] } | undefined;
  const incoming = new Headers(await headers());
  if (
    classifyRequest(incoming, incoming.get("x-identity-path") ?? "/admin") !==
    "admin"
  )
    notFound();
  if (workspacePermissions[screen]) {
    let data: Awaited<ReturnType<typeof loadWorkspace>>;
    try {
      data = await loadWorkspace(
        incoming,
        screen,
        await searchParams,
        route[1],
      );
    } catch (error) {
      if (!(error instanceof AccessError)) throw error;
      if (error.code === "mfa-enroll") redirect(adminPath("/mfa"));
      if (error.code === "mfa") redirect(adminPath("/mfa-verify"));
      if (error.status === 401)
        redirect(adminPath("/login") + "?reason=session");
      redirect(adminPath("/access-denied"));
    }
    if (route[1] && !data.staff.length) notFound();
    return (
      <Workspace
        data={data}
        name={config.name}
        prefix={config.adminPrefix}
        authPath={config.authPath}
      />
    );
  }
  if (screen === "home" || screen === "mfa") {
    try {
      const staff = await requireStaff(
        new Headers(await headers()),
        "studio.access",
        screen === "mfa",
      );
      if (screen === "mfa" && staff.user.twoFactorEnabled)
        redirect(adminPath("/"));
      if (screen === "home")
        profile = {
          name: staff.user.name,
          email: staff.user.email,
          roles: staff.roles.map((r) => r.name),
        };
    } catch (error) {
      if (!(error instanceof AccessError)) throw error;
      if (error.code === "mfa-enroll") redirect(adminPath("/mfa"));
      if (error.code === "mfa") redirect(adminPath("/mfa-verify"));
      if (error.status === 401)
        redirect(adminPath("/login") + "?reason=session");
      redirect(adminPath("/access-denied"));
    }
  }
  return (
    <AuthScreen
      screen={screen}
      name={config.name}
      prefix={config.adminPrefix}
      authPath={config.authPath}
      profile={profile}
      reason={
        typeof (await searchParams).reason === "string"
          ? ((await searchParams).reason as string)
          : undefined
      }
    />
  );
}
