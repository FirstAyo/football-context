import { ArticleDirectory } from "@/components/editorial/article-list";
import {
  editorialPageContext,
  editorialPageError,
} from "@/server/editorial/pages";
import { listArticles } from "@/server/editorial/articles";
import { editorialLookups } from "@/server/editorial/collections";
export const dynamic = "force-dynamic";
export default async function ArticlesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const context = await editorialPageContext("articles");
  let data, lookups;
  try {
    data = await listArticles(context.incoming, await searchParams);
    lookups = await editorialLookups(context.incoming);
  } catch (error) {
    return editorialPageError(error);
  }
  return (
    <ArticleDirectory
      shell={context.shell}
      name={context.config.name}
      prefix={context.config.adminPrefix}
      authPath={context.config.authPath}
      data={data}
      lookups={lookups}
    />
  );
}
