import { and, eq, lt, desc } from "drizzle-orm";
import { AdminShell } from "@/components/admin/shell";
import { ArticlePreview } from "@/components/editorial/article-preview";
import { SnapshotComparison } from "@/components/editorial/snapshot-comparison";
import { ReviewControls } from "@/components/editorial/review-controls";
import {
  editorialPageContext,
  editorialPageError,
} from "@/server/editorial/pages";
import { workflowDetails } from "@/server/editorial/workflow";
import { readArticle } from "@/server/editorial/articles";
import { editorialDb as db } from "@/server/editorial/db";
import { articleRevision } from "@/server/editorial/schema";
import { permit } from "@/server/editorial/policy";
export const dynamic = "force-dynamic";
export default async function ReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const context = await editorialPageContext("review", id);
  const load = async () => {
    permit(context.actor, "articles.review");
    const details = await workflowDetails(context.incoming, id);
    const selected = details.reviewRevisionId;
    const article = selected
      ? await readArticle(context.incoming, id, selected)
      : null;
    const [revision] = selected
      ? await db
          .select()
          .from(articleRevision)
          .where(eq(articleRevision.id, selected))
      : [];
    const [previous] = revision
      ? await db
          .select()
          .from(articleRevision)
          .where(
            and(
              eq(articleRevision.articleId, id),
              lt(articleRevision.version, revision.version),
            ),
          )
          .orderBy(desc(articleRevision.version))
          .limit(1)
      : [];
    return { details, selected, article, revision, previous };
  };
  let loaded;
  try {
    loaded = await load();
  } catch (error) {
    return editorialPageError(error);
  }
  const { details, selected, article, revision, previous } = loaded;
  return (
    <AdminShell
      data={context.shell}
      name={context.config.name}
      prefix={context.config.adminPrefix}
      authPath={context.config.authPath}
    >
      <header className="a-page-header">
        <p className="a-eyebrow">Exact revision review</p>
        <h1>Review submitted content</h1>
        <p>
          Decisions bind to the submitted revision, never to unsaved browser
          edits. Feedback remains private.
        </p>
        <a className="a-button" href={context.config.adminPrefix + "/review"}>
          Back to review queue
        </a>
      </header>
      <ReviewControls
        prefix={context.config.adminPrefix}
        id={id}
        version={details.articleVersion}
      />
      {article ? (
        <>
          <p className="a-alert">
            Submitted revision {revision?.version} · {selected}
          </p>
          {previous && (
            <details className="a-panel">
              <summary>
                Compare previous retained revision with submitted content
              </summary>
              <SnapshotComparison
                left={previous.snapshot}
                right={article.snapshot}
              />
            </details>
          )}
          <ArticlePreview
            article={article}
            prefix={context.config.adminPrefix}
          />
        </>
      ) : (
        <p className="a-alert">
          No submitted revision is available. Open the article to submit saved
          work.
        </p>
      )}
    </AdminShell>
  );
}
