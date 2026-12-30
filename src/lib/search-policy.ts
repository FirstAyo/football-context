import { isIP } from "node:net";
import { getSiteConfig } from "./site-config";

type Environment = Record<string, string | undefined>;
export function searchDeployment(env: Environment = process.env) {
  const { origin } = getSiteConfig(env);
  const domain = new URL(origin);
  const productionDomain =
    domain.port === "" &&
    !isIP(domain.hostname.replace(/^\[|\]$/g, "")) &&
    /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(domain.hostname) &&
    !/\.(?:local|localhost|test|example|invalid|internal|onion)$/.test(domain.hostname);
  const configured =
    env.ADMIN_ROUTING_MODE === "host" &&
    domain.protocol === "https:" &&
    env.PUBLIC_INDEXING_ORIGIN === origin;
  const simulated =
    env.DEPLOYMENT_ENV === "test" &&
    env.FOOTBALL_CONTEXT_SEARCH_QA === "true" &&
    origin === "https://public.identity.test" &&
    env.ADMIN_ORIGIN === "https://admin.identity.test";
  return {
    origin,
    enabled: configured && ((env.DEPLOYMENT_ENV === "production" && productionDomain) || simulated),
  };
}

export function canonicalPage(path: string, env: Environment = process.env) {
  if (!path.startsWith("/") || path.startsWith("//") || /[\\#\p{Cc}\s]/u.test(path))
    throw new Error("Invalid public path");
  const origin = getSiteConfig(env).origin;
  const url = new URL(path, origin);
  if (url.origin !== origin) throw new Error("Invalid canonical origin");
  return url.href;
}

export function articlePath(slug: string) {
  return "/articles/" + encodeURIComponent(slug);
}

export function searchDirectives(eligible: boolean, env: Environment = process.env) {
  const { enabled } = searchDeployment(env);
  return { index: eligible && enabled, follow: enabled };
}
