import { WorkflowWorkspace } from "./workflow-workspace";
import { workflowWorkspace } from "@/server/editorial/workspace";
import {
  editorialPageContext,
  editorialPageError,
} from "@/server/editorial/pages";
export async function EditorialWorkflowPage({
  screen,
  query,
}: {
  screen: "review" | "tasks" | "calendar" | "jobs" | "notifications";
  query: Record<string, string | string[] | undefined>;
}) {
  const context = await editorialPageContext(screen);
  let data;
  try {
    data = await workflowWorkspace(context.incoming, screen, query);
  } catch (error) {
    return editorialPageError(error);
  }
  return (
    <WorkflowWorkspace
      data={data}
      shell={context.shell}
      name={context.config.name}
      prefix={context.config.adminPrefix}
      authPath={context.config.authPath}
    />
  );
}
