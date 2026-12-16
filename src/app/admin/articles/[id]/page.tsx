import { EditorScreen } from "@/components/editorial/editor-screen";
import {
  editorialPageContext,
  editorialPageError,
} from "@/server/editorial/pages";
import { readArticle } from "@/server/editorial/articles";
import { editorialLookups } from "@/server/editorial/collections";
import { permit } from "@/server/editorial/policy";
export const dynamic = "force-dynamic";
export default async function ArticleEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const context = await editorialPageContext(
    "articles",
    id === "new" ? undefined : id,
  );
  let article, lookups;
  try {
    if (id === "new") {
      permit(context.actor, "articles.create");
      article = null;
    } else article = await readArticle(context.incoming, id);
    lookups = await editorialLookups(context.incoming);
  } catch (error) {
    return editorialPageError(error);
  }
  return (
    <EditorScreen
      shell={context.shell}
      name={context.config.name}
      prefix={context.config.adminPrefix}
      authPath={context.config.authPath}
      publicOrigin={context.config.origin}
      article={article}
      lookups={lookups}
    />
  );
}
