import { AdminShell } from "@/components/admin/shell";
import { PageHeader } from "@/components/admin/primitives";
import { MediaBrowser } from "@/components/editorial/media-browser";
import {
  editorialPageContext,
  editorialPageError,
} from "@/server/editorial/pages";
import { listMedia } from "@/server/editorial/media";
export const dynamic = "force-dynamic";
export default async function MediaPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const context = await editorialPageContext("media");
  let data;
  try {
    data = await listMedia(context.incoming, await searchParams);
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
      <PageHeader
        eyebrow="Content / Media"
        title="Every image has a story. And a source."
        description="A private, reusable library of imagery, attribution and usage rights."
      />
      <MediaBrowser prefix={context.config.adminPrefix} initialData={data} />
    </AdminShell>
  );
}
