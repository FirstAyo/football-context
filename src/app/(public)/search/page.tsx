import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { checkRateLimit } from "@/server/identity/rate-limit";
import { publishedContent } from "@/server/editorial/published";
import { hubDirectory } from "@/server/football/published";
import { Reader, Stories } from "../stories";
import { pageMetadata } from "@/server/search-metadata";

type Params = { q?: string; type?: string; page?: string };
const querySchema = (params: Params): {
  term: string; type: "articles" | "team" | "competition"; page: number;
} => {
  const { q = "", type = "articles", page: raw = "1" } = params;
  if (typeof q !== "string" || q.length > 80 || /[\p{Cc}]/u.test(q) ||
    typeof raw !== "string" || !/^[1-9]\d{0,3}$/.test(raw) || Number(raw) > 100 ||
    (type !== "articles" && type !== "team" && type !== "competition")) notFound();
  return { term: q.trim(), type, page: Number(raw) };
};
export async function generateMetadata({ searchParams }: { searchParams: Promise<Params> }) {
  const { term, type, page } = querySchema(await searchParams);
  const query = new URLSearchParams();
  if (term) query.set("q", term);
  if (type !== "articles") query.set("type", type);
  if (page > 1) query.set("page", String(page));
  return pageMetadata("Search", undefined, "/search" + (query.size ? "?" + query : ""), false);
}
export default async function Search({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const { term, type, page } = querySchema(await searchParams);
  const allowed =
    term.length >= 2 &&
    (await checkRateLimit(await headers(), "public-search", 60, 60));
  const articles =
    allowed && type === "articles"
      ? await publishedContent({ page, term })
      : [];
  const entities =
    allowed && type !== "articles"
      ? await hubDirectory(type, { page, term })
      : null;
  const link = (n: number) =>
    "?" + new URLSearchParams({ q: term, type, page: String(n) });
  const more = entities ? entities.total > page * 20 : articles.length === 20;
  return (
    <Reader>
      <h1>Search</h1>
      <form action="/search">
        <label>
          Search for{" "}
          <input
            defaultValue={term}
            name="q"
            type="search"
            minLength={2}
            maxLength={80}
            required
          />
        </label>
        <label>
          {" "}
          Find{" "}
          <select name="type" defaultValue={type}>
            <option value="articles">Articles</option>
            <option value="team">Teams</option>
            <option value="competition">Competitions</option>
          </select>
        </label>
        <button type="submit">Search</button>
      </form>
      {term.length < 2 ? (
        <p>Enter at least two characters.</p>
      ) : !allowed ? (
        <p role="alert">Please wait a minute before searching again.</p>
      ) : (
        <>
          <p role="status">
            {articles.length || entities?.items.length
              ? "Results for"
              : "No results for"}{" "}
            “{term}”
          </p>
          <Stories items={articles} />
          {entities?.items.map((item) => (
            <p key={item.id}>
              <a href={"/" + item.kind + "s/" + item.slug}>{item.name}</a> ·{" "}
              {item.region}
            </p>
          ))}
          <nav aria-label="Search pages">
            {page > 1 && <a href={link(page - 1)}>Previous</a>}
            {more && page < 100 && <a href={link(page + 1)}>Next</a>}
          </nav>
        </>
      )}
    </Reader>
  );
}
