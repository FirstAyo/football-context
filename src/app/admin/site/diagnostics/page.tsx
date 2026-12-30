import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/shell";
import { editorialPageContext } from "@/server/editorial/pages";
import { searchDiagnostics } from "@/server/search-diagnostics";
import { queryText, queryPage, type PublicQuery } from "@/lib/football/discovery";
import "../site.css";

export default async function Page({ searchParams }: { searchParams: Promise<PublicQuery> }) {
  const { actor, shell, config } = await editorialPageContext("site");
  if (!actor.permissions.has("owners.manage")) redirect(config.adminPrefix + "/access-denied");
  const raw = await searchParams;
  const term = queryText(raw.q, 80).toLowerCase();
  const result = await searchDiagnostics(await headers());
  const filtered = result.findings.filter(({ title, issue, path }) =>
    (title + " " + issue + " " + path).toLowerCase().includes(term));
  const page = Math.min(queryPage(raw.page), Math.max(1, Math.ceil(filtered.length / 25)));
  const href = (target: number) => "?" + new URLSearchParams({ q: term, page: String(target) });
  return <AdminShell data={shell} name={config.name} prefix={config.adminPrefix} authPath={config.authPath}>
    <section className="site-workspace site-diagnostics">
      <header className="site-title">
        <div><p>Website</p><h1>SEO and discoverability</h1>
          <p>{result.site.enabled ? "Indexing enabled by deployment" : "Indexing disabled by deployment"}</p>
        </div>
        <a className="a-button" href={config.adminPrefix + "/site?module=search"}>Search settings</a>
      </header>
      <div className="site-inline-fields site-diagnostic-counts">
        <p><strong>{result.articleCount}</strong> published articles checked</p>
        <p><strong>{result.routeCount}</strong> modeled destinations</p>
        <p><strong>{result.findings.length}</strong> findings</p>
      </div>
      <p>Recorded <time dateTime={result.scannedAt}>{result.scannedAt}</time>. Scope: newest 200 active editions and clean collection routes. {result.partial ? "Older editions are outside the scan." : "All active editions fit in the sample."}</p>
      <p>{result.reachableViaLatest} sampled articles are reachable through modeled Latest pagination. Checks cover editorial links, titles, descriptions, headings, byline, alt text and cover credit. This scan does not fetch URLs or inspect search engine results. Unknown destinations and older redirect aliases need manual verification.</p>
      <form className="site-diagnostic-filter">
        <label>Filter findings <input type="search" name="q" defaultValue={term} maxLength={80} /></label>
        <button className="a-button primary">Check published articles</button>
      </form>
      {!filtered.length && <p>{result.articleCount ? "No findings match this filter." : "Publish an article to inspect its metadata and links here."}</p>}
      <ul className="site-history">
        {filtered.slice((page - 1) * 25, page * 25).map(({ path, title, issue, severity }) => (
          <li key={path + issue}><div><strong>{title}</strong><p>{severity === "error" ? "Error" : "Review"} · {issue}</p></div>
            <a className="a-button" href={result.site.origin + path}>View published article</a></li>
        ))}
      </ul>
      <nav className="site-actions" aria-label="Finding pages">
        {page > 1 && <a href={href(page - 1)}>Previous</a>}
        {page * 25 < filtered.length && <a href={href(page + 1)}>Next</a>}
      </nav>
    </section>
  </AdminShell>;
}
