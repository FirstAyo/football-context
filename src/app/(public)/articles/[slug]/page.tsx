import { ArticleReader } from "../article-reader";
export { generateMetadata } from "../article-reader";
export const dynamic = "force-dynamic";
export default async function Article({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return <ArticleReader slug={(await params).slug} />;
}
