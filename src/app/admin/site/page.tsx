import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/shell";
import { editorialPageContext } from "@/server/editorial/pages";
import { websiteWorkspace } from "@/server/website";
import { websiteModules } from "@/lib/website";
import { searchDeployment } from "@/lib/search-policy";
import { SiteEditor } from "./editor";
import "./site.css";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ module?: string; page?: string }>;
}) {
  const { actor, shell, config } = await editorialPageContext("site");
  if (!actor.permissions.has("owners.manage"))
    redirect(config.adminPrefix + "/access-denied");
  const raw = await searchParams;
  const selected =
    websiteModules.find((key) => key === raw.module) ?? "branding";
  const page =
    raw.page && /^[1-9][0-9]?$/.test(raw.page) ? Number(raw.page) : 1;
  const model = await websiteWorkspace(await headers(), page);
  return (
    <AdminShell
      data={shell}
      name={config.name}
      prefix={config.adminPrefix}
      authPath={config.authPath}
    >
      <SiteEditor
        key={selected + ":" + model.revision + ":" + model.version}
        initial={model}
        selected={selected}
        prefix={config.adminPrefix}
        page={page}
        searchPolicy={searchDeployment()}
      />
    </AdminShell>
  );
}
