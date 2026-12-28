import "server-only";
import { editorialDb as db, type EditorialDb } from "../editorial/db";
import {
  getEditorialActor,
  lockActor,
  permit,
  EditorialError,
  type EditorialActor,
} from "../editorial/policy";
import { requireAdminOrigin } from "../host-policy";
import type { Permission } from "../identity/permissions";
export { EditorialError, permit };
export async function footballActor(headers: Headers) {
  const actor = await getEditorialActor(headers);
  permit(actor, "football.view");
  return actor;
}
export async function footballMutation<T>(
  headers: Headers,
  permission: Permission,
  run: (tx: EditorialDb, actor: EditorialActor) => Promise<T>,
) {
  requireAdminOrigin(headers);
  const initial = await footballActor(headers);
  permit(initial, permission);
  return db.transaction(async (tx) => {
    const actor = await lockActor(tx, initial);
    permit(actor, "football.view");
    permit(actor, permission);
    return run(tx, actor);
  });
}
export function versionCheck<T extends { version: number }>(
  row: T | undefined,
  expected: number,
): asserts row is T {
  if (!row)
    throw new EditorialError(404, "missing", "Football record unavailable");
  if (row.version !== expected)
    throw new EditorialError(
      409,
      "conflict",
      "This record changed. Reload before confirming the current version",
    );
}
export function publicChange(
  actor: EditorialActor,
  wasLive: boolean,
  willLive: boolean,
) {
  if (wasLive || willLive) permit(actor, "placements.manage");
}
