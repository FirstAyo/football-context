import { writeFileSync, readFileSync } from "node:fs";
import { permissions, systemRoles } from "../src/server/identity/permissions";
// Development migration authoring only. No database connection or secret access.
const journalPath = "drizzle/meta/_journal.json";
const journal = JSON.parse(readFileSync(journalPath, "utf8"));
if (
  journal.entries.some(
    (entry: { tag: string }) => entry.tag === "0006_editorial_policy",
  )
)
  throw new Error("Policy migration already generated");
const literal = (value: string) => "'" + value.replaceAll("'", "''") + "'";
const inserts = Object.entries(permissions)
  .map(([id, description]) => `(${literal(id)},${literal(description)})`)
  .join(",\n");
const grants = Object.entries(systemRoles)
  .flatMap(([id, role]) =>
    role.permissions.map(
      (permission) => `(${literal(id)},${literal(permission)})`,
    ),
  )
  .join(",\n");
writeFileSync(
  "drizzle/0006_editorial_policy.sql",
  `-- Additive catalog grants; protected-role trigger permits only the migration owner.\nINSERT INTO staff_permission (id,description) VALUES\n${inserts}\nON CONFLICT (id) DO NOTHING;\n--> statement-breakpoint\nINSERT INTO staff_role_permission (role_id,permission_id) VALUES\n${grants}\nON CONFLICT DO NOTHING;\n--> statement-breakpoint\nCREATE FUNCTION editorial_collection_parent_policy() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$\nBEGIN\n PERFORM pg_advisory_xact_lock(740202);\n IF TG_OP='UPDATE' AND NEW.kind<>OLD.kind THEN RAISE EXCEPTION 'Collection kind is immutable'; END IF;\n IF NEW.parent_id IS NOT NULL THEN\n  IF NOT EXISTS(SELECT 1 FROM public.editorial_collection WHERE id=NEW.parent_id AND kind=NEW.kind) THEN RAISE EXCEPTION 'Parent must have matching kind'; END IF;\n  IF EXISTS(WITH RECURSIVE ancestors AS (SELECT id,parent_id FROM public.editorial_collection WHERE id=NEW.parent_id UNION ALL SELECT p.id,p.parent_id FROM public.editorial_collection p JOIN ancestors a ON p.id=a.parent_id) SELECT 1 FROM ancestors WHERE id=NEW.id) THEN RAISE EXCEPTION 'Circular collection hierarchy'; END IF;\n END IF;\n RETURN NEW;\nEND $$;\n--> statement-breakpoint\nCREATE TRIGGER editorial_collection_parent_guard BEFORE INSERT OR UPDATE OF parent_id,kind ON editorial_collection FOR EACH ROW EXECUTE FUNCTION editorial_collection_parent_policy();\n`,
);
journal.entries.push({
  idx: 6,
  version: "7",
  when: Math.max(Date.now(), journal.entries.at(-1).when + 1),
  tag: "0006_editorial_policy",
  breakpoints: true,
});
writeFileSync(journalPath, JSON.stringify(journal, null, 2) + "\n");
console.log("Authored additive editorial policy migration; no data changed.");
