import { AdminShell } from "@/components/admin/shell";
import { ArticlePreview } from "@/components/editorial/article-preview";
import {
  editorialPageContext,
  editorialPageError,
} from "@/server/editorial/pages";
import { readArticle } from "@/server/editorial/articles";
export const dynamic = "force-dynamic";
export default async function PreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const context = await editorialPageContext("articles", id);
  let article;
  try {
    article = await readArticle(context.incoming, id, query.revision);
  } catch (error) {
    return editorialPageError(error);
  }
  return (
    <AdminShell
      data={context.shell}
      name={context.config.name}
      prefix={context.config.adminPrefix}
      authPath={context.config.authPath}
    >
      <div className="preview-controls">
        <a
          className="a-button"
          href={context.config.adminPrefix + "/articles/" + id}
        >
          ← Back to draft
        </a>
        <nav aria-label="Preview width">
          <a
            href={"?view=desktop"}
            aria-current={query.view !== "mobile" ? "page" : undefined}
          >
            Desktop
          </a>
          <a
            href={"?view=mobile"}
            aria-current={query.view === "mobile" ? "page" : undefined}
          >
            Mobile
          </a>
        </nav>
        <span>Authenticated · Noindex · No advertising</span>
      </div>
      <ArticlePreview
        article={article}
        prefix={context.config.adminPrefix}
        mobile={query.view === "mobile"}
      />
    </AdminShell>
  );
}
