"use client";
import { PublishingPanel } from "./publishing-panel";
export function ReviewControls({
  prefix,
  id,
  version,
}: {
  prefix: string;
  id: string;
  version: number;
}) {
  return (
    <PublishingPanel
      prefix={prefix}
      id={id}
      version={version}
      dirty={false}
      busy={false}
      onSave={async () => null}
    />
  );
}
