import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { identityConfig } from "@/lib/identity-config";
import { requireStaff, AccessError } from "@/server/identity/guards";
import { EditorialError } from "@/server/editorial/policy";
import { websitePreview, websiteWorkspace } from "@/server/website";
import { HomeReader } from "@/app/(public)/home-reader";
import { KnowledgeReader } from "@/app/(public)/learning-pages";
import { Directory } from "@/app/(public)/directory";
import { Reader, PageHead, Stories } from "@/app/(public)/stories";
import { ArticleReader } from "@/app/(public)/articles/article-reader";
import { InstitutionBody } from "@/app/(public)/institution";
import { publishedContent } from "@/server/editorial/published";
import "../site.css";

const previewOptions = z.object({
  surface: z.enum([
    "home",
    "knowledge",
    "teams",
    "competitions",
    "article",
    "archive",
    "page",
  ]),
  theme: z.enum(["light", "dark"]),
  view: z.enum(["draft", "live"]),
  revision: z.coerce.number().int().nonnegative(),
  page: z.string().max(40).optional(),
});
export const metadata = {
  title: "Private website preview",
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const request = await headers();
  try {
    await requireStaff(request, "owners.manage");
  } catch (error) {
    if (error instanceof AccessError)
      redirect(
        identityConfig().adminPrefix +
          (error.status === 401 ? "/login" : "/access-denied"),
      );
    notFound();
  }
  const parsed = previewOptions.safeParse(await searchParams);
  if (!parsed.success) notFound();
  const { surface, theme, view, revision, page } = parsed.data;
  const site = await websitePreview(
    request,
    revision,
    surface === "page" || view === "live",
  ).catch((error: unknown) => {
    if (error instanceof EditorialError && error.code === "conflict")
      return null;
    throw error;
  });
  if (!site)
    return (
      <main>
        <h1>Preview revision changed</h1>
        <p>Reload the Website workspace and open the saved draft again.</p>
      </main>
    );
  let reader;
  if (surface === "page") {
    const workspace = await websiteWorkspace(request);
    const record = workspace.pages.find((row) => row.live.key === page);
    const selected =
      view === "draft"
        ? record?.revision === revision
          ? record.draft
          : null
        : record?.live;
    reader = (
      <Reader website={site} themeOverride={theme}>
        {selected ? (
          <InstitutionBody item={selected} />
        ) : (
          <PageHead title="Preview unavailable">
            <p>Save the current page draft and reopen the preview.</p>
          </PageHead>
        )}
      </Reader>
    );
  } else if (surface === "home")
    reader = <HomeReader website={site} theme={theme} />;
  else if (surface === "knowledge")
    reader = <KnowledgeReader website={site} theme={theme} />;
  else if (surface === "teams" || surface === "competitions")
    reader = (
      <Directory
        name={surface}
        query={Promise.resolve({})}
        website={site}
        theme={theme}
      />
    );
  else {
    const articles = await publishedContent({
      size: surface === "article" ? 1 : 6,
    });
    if (surface === "article" && articles.length)
      reader = (
        <ArticleReader slug={articles[0].slug} website={site} theme={theme} />
      );
    else
      reader = (
        <Reader website={site} themeOverride={theme}>
          <PageHead
            title={surface === "article" ? "Article preview" : "Latest"}
          >
            {!articles.length && (
              <p>No published articles are available for preview.</p>
            )}
          </PageHead>
          <Stories
            items={articles}
            mode={site.presentation.listings === "list" ? "compact" : "grid"}
          />
        </Reader>
      );
  }

  return (
    <>
      <div role="status" className="site-preview-banner">
        Private preview ·{" "}
        {view === "draft" ? "Draft revision " + revision : "Live settings"}
      </div>
      <div inert>{reader}</div>
    </>
  );
}
