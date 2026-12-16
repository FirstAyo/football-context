"use client";
import type { useEditorialCommand } from "./commands";
import { X, Check } from "lucide-react";
export function EditorialFeedback({
  command,
}: {
  command: ReturnType<typeof useEditorialCommand>;
}) {
  return (
    <>
      {command.error && (
        <p className="a-alert error" role="alert">
          {command.error}
        </p>
      )}
      {command.notice && (
        <div className="a-toast" role="status">
          <Check size={16} />
          {command.notice}
          <button
            className="a-icon"
            onClick={command.clear}
            aria-label="Dismiss notification"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </>
  );
}
export function date(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}
export function size(bytes: number) {
  return bytes >= 1048576
    ? `${(bytes / 1048576).toFixed(1)} MB`
    : `${Math.ceil(bytes / 1024)} KB`;
}
export function pageHref(
  prefix: string,
  resource: string,
  query: Record<string, string | number>,
  page: number,
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value && key !== "page") params.set(key, String(value));
  params.set("page", String(page));
  return prefix + "/" + resource + "?" + params;
}
