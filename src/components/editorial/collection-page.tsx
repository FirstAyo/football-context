import { CollectionManager } from "./collection-manager";
import { AuthorManager } from "./author-manager";
import {
  editorialPageContext,
  editorialPageError,
} from "@/server/editorial/pages";
import {
  listCollections,
  listAuthors,
  editorialLookups,
} from "@/server/editorial/collections";
import type { CollectionKind } from "@/lib/editorial/content";
export async function CollectionPage({
  kind,
  searchParams,
}: {
  kind: CollectionKind;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resource =
    kind === "category"
      ? "categories"
      : kind === "tag"
        ? "tags"
        : kind === "topic"
          ? "topics"
          : "series";
  const context = await editorialPageContext(resource);
  let data, lookups;
  try {
    data = await listCollections(context.incoming, kind, await searchParams);
    lookups = await editorialLookups(context.incoming);
  } catch (error) {
    return editorialPageError(error);
  }
  return (
    <CollectionManager
      shell={context.shell}
      name={context.config.name}
      prefix={context.config.adminPrefix}
      authPath={context.config.authPath}
      kind={kind}
      data={data}
      lookups={lookups}
    />
  );
}
export async function AuthorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const context = await editorialPageContext("authors");
  let data, lookups;
  try {
    data = await listAuthors(context.incoming, await searchParams);
    lookups = await editorialLookups(context.incoming);
  } catch (error) {
    return editorialPageError(error);
  }
  return (
    <AuthorManager
      shell={context.shell}
      name={context.config.name}
      prefix={context.config.adminPrefix}
      authPath={context.config.authPath}
      data={data}
      lookups={lookups}
    />
  );
}
