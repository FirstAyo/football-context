import { readFileSync, writeFileSync } from "node:fs";
import { permissions, systemRoles } from "../src/server/identity/permissions";
const path = "drizzle/meta/_journal.json",
  journal = JSON.parse(readFileSync(path, "utf8"));
if (
  journal.entries.some(
    (row: { tag: string }) => row.tag === "0010_football_policy",
  )
)
  throw new Error("Football policy already authored");
const quote = (value: string) => "'" + value.replaceAll("'", "''") + "'";
const catalog = Object.entries(permissions)
  .map(([id, label]) => `(${quote(id)},${quote(label)})`)
  .join(",\n");
const grants = Object.entries(systemRoles)
  .flatMap(([role, definition]) =>
    [...new Set(definition.permissions)].map(
      (permission) => `(${quote(role)},${quote(permission)})`,
    ),
  )
  .join(",\n");
writeFileSync(
  "drizzle/0010_football_policy.sql",
  `-- Additive football permissions, invariant guards; no factual entities seeded.\nINSERT INTO staff_permission(id,description) VALUES\n${catalog}\nON CONFLICT DO NOTHING;\n--> statement-breakpoint\nINSERT INTO staff_role_permission(role_id,permission_id) VALUES\n${grants}\nON CONFLICT DO NOTHING;\n--> statement-breakpoint\nCREATE FUNCTION football_hub_kind_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$ BEGIN IF NEW.kind<>OLD.kind THEN RAISE EXCEPTION 'Football entity kind is immutable'; END IF; RETURN NEW; END $$;\n--> statement-breakpoint\nCREATE TRIGGER football_hub_kind_guard BEFORE UPDATE ON football_hub FOR EACH ROW EXECUTE FUNCTION football_hub_kind_immutable();\n--> statement-breakpoint\nCREATE FUNCTION football_fixture_membership_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$ BEGIN IF NEW.membership_policy='strict' AND (SELECT count(*) FROM football_membership m WHERE m.season_id=NEW.season_id AND m.team_id IN (NEW.home_id,NEW.away_id))<>2 THEN RAISE EXCEPTION 'Fixture teams must be members of this exact season'; END IF; RETURN NEW; END $$;\n--> statement-breakpoint\nCREATE TRIGGER football_fixture_membership_check BEFORE INSERT OR UPDATE ON football_fixture FOR EACH ROW EXECUTE FUNCTION football_fixture_membership_guard();\n--> statement-breakpoint\nCREATE FUNCTION football_membership_history_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,public AS $$ BEGIN IF EXISTS(SELECT 1 FROM football_fixture f WHERE f.season_id=OLD.season_id AND f.membership_policy='strict' AND OLD.team_id IN (f.home_id,f.away_id)) THEN RAISE EXCEPTION 'Historical fixture membership must be retained'; END IF; RETURN OLD; END $$;\n--> statement-breakpoint\nCREATE TRIGGER football_membership_history_check BEFORE DELETE OR UPDATE ON football_membership FOR EACH ROW EXECUTE FUNCTION football_membership_history_guard();\n`,
);
journal.entries.push({
  idx: 10,
  version: "7",
  when: Math.max(Date.now(), journal.entries.at(-1).when + 1),
  tag: "0010_football_policy",
  breakpoints: true,
});
writeFileSync(path, JSON.stringify(journal, null, 2) + "\n");
console.log(
  "Authored football policy migration without modifying applied history.",
);
