import type { EditorialPageContext } from "@/server/editorial/pages";
import type {
  editorialLookups,
  listCollections,
  listAuthors,
} from "@/server/editorial/collections";
import type { listArticles, readArticle } from "@/server/editorial/articles";
import type { listMedia } from "@/server/editorial/media";
export type ShellProps = {
  shell: EditorialPageContext["shell"];
  name: string;
  prefix: string;
  authPath: string;
};
export type Lookups = Awaited<ReturnType<typeof editorialLookups>>;
export type ArticleList = Awaited<ReturnType<typeof listArticles>>;
export type ArticleDetail = Awaited<ReturnType<typeof readArticle>>;
export type CollectionList = Awaited<ReturnType<typeof listCollections>>;
export type AuthorList = Awaited<ReturnType<typeof listAuthors>>;
export type MediaList = Awaited<ReturnType<typeof listMedia>>;
