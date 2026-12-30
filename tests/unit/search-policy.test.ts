import test from "node:test";
import assert from "node:assert/strict";
import { articlePath, canonicalPage, searchDeployment, searchDirectives } from "../../src/lib/search-policy";
import { responsiveSources, renditionList } from "../../src/lib/image-variants";

const publicOrigin = "https://football.example.org";
const launch = {
  PUBLIC_ORIGIN: publicOrigin, ADMIN_ROUTING_MODE: "host", PUBLIC_INDEXING_ORIGIN: publicOrigin, DEPLOYMENT_ENV: "production",
};

test("public index policy requires deployment, matching origin and public HTTPS", () => {
  assert.deepEqual(searchDirectives(true, launch), {index: true, follow: true});
  assert.deepEqual(searchDirectives(false, launch), {index: false, follow: true});
  for (const deployment of ["staging", "local", "test"])
    assert.equal(searchDeployment({...launch, DEPLOYMENT_ENV: deployment}).enabled, false);
  for (const origin of ["http://local.example.org", "https://10.0.0.3", "https://admin.identity.test", "https://example.internal", "https://www.example.org:9443"])
    assert.equal(searchDeployment({...launch, PUBLIC_ORIGIN: origin, PUBLIC_INDEXING_ORIGIN: origin}).enabled, false);
  assert.equal(searchDeployment({...launch, PUBLIC_INDEXING_ORIGIN: "https://another.example.org"}).enabled, false);
  assert.equal(searchDeployment({
    ...launch, DEPLOYMENT_ENV: "test", FOOTBALL_CONTEXT_SEARCH_QA: "true",
    ADMIN_ORIGIN: "https://admin.identity.test", PUBLIC_ORIGIN: "https://public.identity.test",
    PUBLIC_INDEXING_ORIGIN: "https://public.identity.test",
  }).enabled, true);
});

test("absolute canonicals use configured origin and reject network-relative or malformed paths", () => {
  assert.equal(canonicalPage(articlePath("match-analysis"), launch), publicOrigin + "/articles/match-analysis");
  assert.throws(() => canonicalPage("//untrusted.example.org/path", launch));
  assert.throws(() => canonicalPage("/\\untrusted.example.org/path", launch));
});

test("rendered responsive URLs use actual finite widths and explicit formats", () => {
  const item = {width: 480, height: 270, digest: "a".repeat(64), bytes: 1200, format: "webp" as const};
  const variants = renditionList.parse([item, {...item, width: 768}, {...item, format: "avif"}]);
  assert.deepEqual(responsiveSources("sample", variants), {
    webp: "/media/sample/v1-480.webp 480w, /media/sample/v1-768.webp 768w",
    avif: "/media/sample/v1-480.avif 480w",
  });
  assert.equal(renditionList.safeParse([{...item, width: 500}]).success, false);
});
