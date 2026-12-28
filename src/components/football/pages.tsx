import { FootballDirectory } from "./directory";
import { FootballDetail } from "./detail";
import {
  editorialPageContext,
  editorialPageError,
} from "@/server/editorial/pages";
import {
  footballDirectory,
  entityDetail,
  type FootballResource,
} from "@/server/football/entities";
import { footballCatalog } from "@/server/football/queries";
import { curationDetails } from "@/server/football/curation";
export async function FootballPage({
  resource,
  id,
  query = {},
}: {
  resource: FootballResource;
  id?: string;
  query?: Record<string, string | string[] | undefined>;
}) {
  const context = await editorialPageContext(resource, id);
  const props = {
    shell: context.shell,
    name: context.config.name,
    prefix: context.config.adminPrefix,
    authPath: context.config.authPath,
  };
  if (!id) {
    let data;
    try {
      data = await footballDirectory(context.incoming, resource, query);
    } catch (error) {
      return editorialPageError(error);
    }
    return <FootballDirectory {...props} data={data} />;
  }
  const load = async () => {
    const detail = await entityDetail(context.incoming, resource, id);
    const [catalog, curation] = await Promise.all([
      footballCatalog(context.incoming),
      resource === "seasons"
        ? Promise.resolve({ primary: null, featured: [] })
        : curationDetails(
            context.incoming,
            resource === "fixtures" ? { fixtureId: id } : { hubId: id },
          ),
    ]);
    return { detail, catalog, curation };
  };
  let data;
  try {
    data = await load();
  } catch (error) {
    return editorialPageError(error);
  }
  return (
    <FootballDetail
      {...props}
      {...data}
      deployment={context.config.deployment}
    />
  );
}
