export function getSiteConfig(env: Record<string, string | undefined>) {
  const name = (env.SITE_NAME ?? "Football Context").trim();
  if (!name || name.length > 80)
    throw new Error("Invalid SITE_NAME configuration");
  const origin = new URL(env.PUBLIC_ORIGIN ?? "http://localhost:3000");
  if (
    !["http:", "https:"].includes(origin.protocol) ||
    origin.username ||
    origin.password ||
    origin.pathname !== "/" ||
    origin.search ||
    origin.hash
  ) {
    throw new Error("Invalid PUBLIC_ORIGIN configuration");
  }
  return { name, origin: origin.origin };
}
