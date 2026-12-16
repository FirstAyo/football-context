import { EditorialWorkflowPage } from "@/components/editorial/workflow-page";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <EditorialWorkflowPage screen="notifications" query={await searchParams} />
  );
}
