import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin/shell";
import { editorialPageContext } from "@/server/editorial/pages";
import { loadSettings } from "@/server/publication-settings";
import { SiteEditor } from "./editor";

export default async function Page() {
  const { actor, shell, config } = await editorialPageContext("site");
  if (!actor.permissions.has("owners.manage"))
    redirect(config.adminPrefix + "/access-denied");
  const { version, config: initial } = await loadSettings();
  return (
    <AdminShell
      data={shell}
      name={config.name}
      prefix={config.adminPrefix}
      authPath={config.authPath}
    >
      <SiteEditor
        key={version}
        initial={initial}
        version={version}
        prefix={config.adminPrefix}
      />
    </AdminShell>
  );
}
