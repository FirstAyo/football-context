import { getSiteConfig } from "./site-config";

export type IdentityEnvironment = Record<string, string | undefined>;
export function identityConfig(env: IdentityEnvironment = process.env) {
  const site = getSiteConfig(env);
  const deployment = env.DEPLOYMENT_ENV ?? "local";
  const mode = env.ADMIN_ROUTING_MODE ?? "path";
  if (
    !["local", "test", "staging", "production"].includes(deployment) ||
    !["path", "host"].includes(mode)
  )
    throw new Error("Invalid deployment configuration");
  const admin = new URL(
    getSiteConfig({ PUBLIC_ORIGIN: env.ADMIN_ORIGIN ?? site.origin }).origin,
  );
  const deployed = deployment === "production" || deployment === "staging";
  if (
    deployed &&
    (mode !== "host" ||
      admin.protocol !== "https:" ||
      new URL(site.origin).protocol !== "https:" ||
      admin.hostname === new URL(site.origin).hostname)
  )
    throw new Error("Dedicated HTTPS administrative host required");
  if (mode === "path" && admin.origin !== site.origin)
    throw new Error("Path mode requires the same local origin");
  if (mode === "path" && admin.protocol !== "http:")
    throw new Error(
      "Local path mode requires HTTP; use separate host mode for HTTPS",
    );
  if (
    mode === "host" &&
    (admin.protocol !== "https:" ||
      new URL(site.origin).protocol !== "https:" ||
      admin.hostname === new URL(site.origin).hostname)
  )
    throw new Error("Host mode requires distinct HTTPS hosts");
  if (mode === "host" && admin.origin === site.origin)
    throw new Error("Host mode requires distinct origins");
  if (mode === "host" && (env.TRUSTED_PROXY_TOKEN?.length ?? 0) < 32)
    throw new Error("Trusted proxy configuration required");
  return {
    ...site,
    adminOrigin: admin.origin,
    adminHost: admin.host,
    publicHost: new URL(site.origin).host,
    deployment,
    mode,
    deployed,
    secure: admin.protocol === "https:",
    adminPrefix: mode === "path" ? "/admin" : "",
    authPath: mode === "path" ? "/admin/api/auth" : "/api/auth",
  };
}

export function adminPath(path = "", env: IdentityEnvironment = process.env) {
  if (
    path &&
    (!path.startsWith("/") || path.startsWith("//") || /[\\\r\n]/.test(path))
  )
    throw new Error("Invalid administrative path");
  return identityConfig(env).adminPrefix + (path || "/");
}

export function adminURL(path = "", env: IdentityEnvironment = process.env) {
  return identityConfig(env).adminOrigin + adminPath(path, env);
}
