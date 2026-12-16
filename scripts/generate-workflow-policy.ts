import { readFileSync, writeFileSync } from "node:fs";
import { permissions, systemRoles } from "../src/server/identity/permissions";
const path = "drizzle/meta/_journal.json",
  journal = JSON.parse(readFileSync(path, "utf8"));
if (
  journal.entries.some(
    (entry: { tag: string }) => entry.tag === "0008_workflow_policy",
  )
)
  throw new Error("Workflow policy already authored");
const quote = (value: string) => "'" + value.replaceAll("'", "''") + "'";
const catalog = Object.entries(permissions)
  .map(([id, label]) => `(${quote(id)},${quote(label)})`)
  .join(",\n");
const grants = Object.entries(systemRoles)
  .flatMap(([id, role]) =>
    [...new Set(role.permissions)].map(
      (permission) => `(${quote(id)},${quote(permission)})`,
    ),
  )
  .join(",\n");
writeFileSync(
  "drizzle/0008_workflow_policy.sql",
  `-- Additive workflow catalog/grants; preserve custom roles and all existing content.\nINSERT INTO staff_permission(id,description) VALUES\n${catalog}\nON CONFLICT(id) DO NOTHING;\n--> statement-breakpoint\nINSERT INTO staff_role_permission(role_id,permission_id) VALUES\n${grants}\nON CONFLICT DO NOTHING;\n--> statement-breakpoint\nINSERT INTO editorial_workflow(article_id,state) SELECT id,'draft' FROM editorial_article ON CONFLICT DO NOTHING;\n--> statement-breakpoint\nCREATE FUNCTION editorial_approval_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$ BEGIN IF NEW.id<>OLD.id OR NEW.article_id<>OLD.article_id OR NEW.revision_id<>OLD.revision_id OR NEW.actor_id<>OLD.actor_id OR NEW.method<>OLD.method OR NEW.document<>OLD.document OR NEW.created_at<>OLD.created_at THEN RAISE EXCEPTION 'Approved snapshots are immutable'; END IF; RETURN NEW; END $$;\n--> statement-breakpoint\nCREATE TRIGGER editorial_approval_immutable_guard BEFORE UPDATE ON editorial_approval FOR EACH ROW EXECUTE FUNCTION editorial_approval_immutable();\n`,
);
journal.entries.push({
  idx: 8,
  version: "7",
  when: Math.max(Date.now(), journal.entries.at(-1).when + 1),
  tag: "0008_workflow_policy",
  breakpoints: true,
});
writeFileSync(path, JSON.stringify(journal, null, 2) + "\n");
console.log(
  "Authored workflow policy and content-preserving backfill; no database touched.",
);
