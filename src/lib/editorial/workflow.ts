import { z } from "zod";
export const workflowStates = [
  "draft",
  "submitted",
  "reviewing",
  "changes-requested",
  "approved",
  "scheduled",
  "published",
  "unpublished",
] as const;
export type WorkflowState = (typeof workflowStates)[number];
export const workflowActions = [
  "submit",
  "withdraw",
  "take-review",
  "request-changes",
  "approve",
  "publish",
  "schedule",
  "reschedule",
  "cancel-schedule",
  "unpublish",
  "note",
  "retry-job",
] as const;
export type WorkflowAction = (typeof workflowActions)[number];
export const transitionRules: Record<string, readonly WorkflowState[]> = {
  submit: ["draft", "changes-requested", "unpublished"],
  withdraw: [
    "submitted",
    "reviewing",
    "changes-requested",
    "approved",
    "scheduled",
  ],
  "take-review": ["submitted", "reviewing"],
  "request-changes": ["submitted", "reviewing"],
  approve: ["submitted", "reviewing"],
  publish: [
    "draft",
    "submitted",
    "reviewing",
    "changes-requested",
    "approved",
    "scheduled",
    "published",
    "unpublished",
  ],
  schedule: [
    "draft",
    "submitted",
    "reviewing",
    "changes-requested",
    "approved",
    "scheduled",
    "published",
    "unpublished",
  ],
  reschedule: workflowStates,
  "cancel-schedule": workflowStates,
  unpublish: workflowStates,
  note: workflowStates,
  "retry-job": workflowStates,
};
export const actionPermissions = {
  submit: "articles.submit",
  withdraw: "articles.withdraw",
  "take-review": "articles.review",
  "request-changes": "articles.request-changes",
  approve: "articles.approve",
  publish: "articles.publish",
  schedule: "articles.schedule",
  reschedule: "articles.schedule",
  "cancel-schedule": "articles.schedule",
  unpublish: "articles.unpublish",
  note: "articles.notes",
  "retry-job": "jobs.manage",
} as const;
export const timeZoneSchema = z
  .string()
  .max(100)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Choose a supported IANA time zone");
export function zonedParts(instant: Date, zone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const value = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return {
    year: value("year"),
    month: value("month"),
    day: value("day"),
    hour: value("hour"),
    minute: value("minute"),
    second: value("second"),
  };
}
export function resolveLocalTime(
  local: string,
  zone: string,
  fold: "earlier" | "later" | "reject" = "reject",
) {
  timeZoneSchema.parse(zone);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local))
    throw new Error("Use a local date and time to the minute");
  const naive = new Date(local + ":00Z");
  if (
    !Number.isFinite(naive.getTime()) ||
    naive.toISOString().slice(0, 16) !== local
  )
    throw new Error("Invalid local date or time");
  const offsets = new Set<number>();
  for (let hours = -36; hours <= 36; hours += 6) {
    const instant = new Date(naive.getTime() + hours * 3600000);
    const p = zonedParts(instant, zone);
    offsets.add(
      Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) -
        instant.getTime(),
    );
  }
  const candidates = [...offsets]
    .map((offset) => new Date(naive.getTime() - offset))
    .filter((instant) => {
      const p = zonedParts(instant, zone);
      return (
        Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) ===
        naive.getTime()
      );
    })
    .sort((a, b) => a.getTime() - b.getTime());
  if (!candidates.length)
    throw new Error(
      "This local time does not exist because of a time-zone clock change",
    );
  if (candidates.length > 1 && fold === "reject")
    throw new Error(
      "This local time occurs twice. Choose the earlier or later occurrence",
    );
  return candidates[fold === "later" ? candidates.length - 1 : 0];
}
export function localDateTime(instant: string | Date, zone: string) {
  const p = zonedParts(new Date(instant), zone);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`;
}
export const workflowCommand = z
  .object({
    action: z.enum(workflowActions),
    articleId: z.uuid(),
    articleVersion: z.number().int().positive(),
    workflowVersion: z.number().int().nonnegative(),
    revisionId: z.uuid().optional(),
    jobId: z.uuid().optional(),
    note: z.string().trim().max(4000).default(""),
    correction: z.string().trim().max(1000).default(""),
    localTime: z.string().max(16).optional(),
    timeZone: timeZoneSchema.optional(),
    fold: z.enum(["earlier", "later", "reject"]).default("reject"),
  })
  .strict();
