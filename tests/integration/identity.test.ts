import assert from "node:assert/strict";
import { test, after } from "node:test";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { eq, sql } from "drizzle-orm";
import { db } from "../../src/server/identity/db";
import { getPool } from "../../src/server/database";
import {
  getAuth,
  makeAuth,
  provisioning,
} from "../../src/server/identity/auth";
import { checkRateLimit } from "../../src/server/identity/rate-limit";
import {
  bootstrapOwner,
  createInvitation,
  acceptInvitation,
  setStaffRoles,
  setSuspended,
  revokeStaffSessions,
  createCustomRole,
  manageInvitation,
  manageCustomRole,
} from "../../src/server/identity/staff";
import {
  staffPrivileges,
  requireStaff,
} from "../../src/server/identity/guards";
import * as schema from "../../src/server/identity/schema";
import { CookieJar, emailText, fragmentToken, totp } from "../helpers/identity";
import { POST as authEndpoint } from "../../src/app/admin/api/auth/[...all]/route";
import {
  loadWorkspace,
  sanitizedAuditMetadata,
} from "../../src/server/admin/queries";
import { manageAccount } from "../../src/server/admin/account";

if (
  process.env.DEPLOYMENT_ENV !== "test" ||
  !process.env.POSTGRES_DB?.startsWith("identity_spec_")
)
  throw new Error("Fresh isolated integration DB required");
const runtime = new Pool({
  host: "db",
  database: process.env.POSTGRES_DB,
  user: process.env.TEST_RUNTIME_USER,
  password: process.env.TEST_RUNTIME_PASSWORD,
});
after(async () => {
  await runtime.end();
  await getPool().end();
});
const auth = getAuth();
const password = "Isolated-test-" + randomUUID();
const email = `owner-${randomUUID()}@identity.test`;
const headers = (jar?: CookieJar) =>
  new Headers({
    host: "admin.identity.test",
    "x-forwarded-host": "admin.identity.test",
    "x-forwarded-proto": "https",
    "x-internal-proxy-key": process.env.TRUSTED_PROXY_TOKEN!,
    origin: "https://admin.identity.test",
    "x-identity-path": "/",
    cookie: jar?.header ?? "",
  });

async function verifyEmail(address: string) {
  const token = fragmentToken(
    await emailText(address, "Verify your staff email"),
  );
  await auth.api.verifyEmail({ query: { token } });
}
async function signIn(address: string, suppliedPassword = password) {
  return auth.api.signInEmail({
    body: { email: address, password: suppliedPassword, rememberMe: false },
    headers: headers(),
    asResponse: true,
  });
}

test("isolated identity lifecycle, permissions and failure paths", async (t) => {
  let ownerId = "";
  let writerId = "";
  let administratorId = "";
  const jar = new CookieJar();
  const otherPendingSession = new CookieJar();
  let mfaSecret = "";
  let recoveryCode = "";
  await t.test(
    "clean migrations contain identity and editorial tables with restricted runtime privileges",
    async () => {
      const tables = await runtime.query<{ tablename: string }>(
        "SELECT tablename FROM pg_tables WHERE schemaname='public'",
      );
      assert.equal(tables.rows.length, 61);
      assert.equal(
        tables.rows.filter((row) => row.tablename.startsWith("football_"))
          .length,
        21,
      );
      assert.equal(
        tables.rows.filter((row) => row.tablename.startsWith("staff_")).length,
        14,
      );
      assert.equal(
        tables.rows.filter((row) => row.tablename.startsWith("editorial_"))
          .length,
        26,
      );
      assert.ok(
        tables.rows.some((row) => row.tablename === "editorial_site_settings"),
      );
      for (const statement of [
        "CREATE TABLE public.forbidden_table (id integer)",
        "SELECT rolpassword FROM pg_authid",
        "INSERT INTO staff_setup (id,owner_id) VALUES (1,'untrusted')",
        "DELETE FROM staff_audit",
        "UPDATE staff_role SET name='changed' WHERE id='owner'",
        "UPDATE staff_role_permission SET role_id='writer' WHERE role_id='owner'",
        "UPDATE editorial_website_edition SET data='{}'",
        "DELETE FROM editorial_website_edition",
      ])
        await assert.rejects(runtime.query(statement));
      const rows = await runtime.query(
        "SELECT rolsuper, rolcreatedb, rolcreaterole, rolreplication FROM pg_roles WHERE rolname=current_user",
      );
      assert.deepEqual(rows.rows[0], {
        rolsuper: false,
        rolcreatedb: false,
        rolcreaterole: false,
        rolreplication: false,
      });
    },
  );
  await t.test(
    "owner bootstrap is transactional, invitation-only and cannot be repeated",
    async () => {
      ownerId = (
        await bootstrapOwner({ email, password, name: "Integration Owner" })
      ).id;
      assert((await staffPrivileges(ownerId)).permissions.has("owners.manage"));
      await assert.rejects(
        bootstrapOwner({
          email: "second@identity.test",
          password,
          name: "Unwanted Owner",
        }),
      );
      await assert.rejects(
        auth.api.signUpEmail({
          body: { email: "public@identity.test", password, name: "Public" },
        }),
      );
      assert.equal((await db.select().from(schema.user)).length, 1);
      assert.equal((await db.select().from(schema.setup)).length, 1);
    },
  );
  await t.test(
    "unverified account cannot sign in; wrong credentials are rejected",
    async () => {
      assert(ownerId, "Owner setup prerequisite must succeed");
      assert.equal((await signIn(email)).status, 403);
      assert.equal((await signIn(email, "incorrect-password")).status, 401);
      assert.equal(
        (await signIn("absent@identity.test", "incorrect-password")).status,
        401,
      );
      await verifyEmail(email);
    },
  );
  await t.test(
    "production host cookie attributes and MFA enrollment boundary",
    async () => {
      const response = await signIn(email);
      assert.equal(response.status, 200);
      jar.absorb(response);
      otherPendingSession.absorb(await signIn(email));
      const cookie = response.headers
        .getSetCookie()
        .find((value) => value.startsWith("__Host-staff.session_token="));
      assert(
        Boolean(
          cookie &&
          /; Secure/i.test(cookie) &&
          /; HttpOnly/i.test(cookie) &&
          /; Path=\//i.test(cookie) &&
          /; SameSite=Lax/i.test(cookie) &&
          !/; Domain=/i.test(cookie),
        ),
        "Session cookie attributes must be secure and host-only",
      );
      await assert.rejects(
        requireStaff(headers(jar)),
        (error) => (error as { code: string }).code === "mfa-enroll",
      );
      const enrollment = await auth.api.enableTwoFactor({
        body: { password },
        headers: headers(jar),
        asResponse: true,
      });
      assert.equal(enrollment.status, 200);
      jar.absorb(enrollment);
      const details = (await enrollment.json()) as {
        totpURI: string;
        backupCodes: string[];
      };
      mfaSecret = new URL(details.totpURI).searchParams.get("secret")!;
      recoveryCode = details.backupCodes[0];
      const verified = await auth.api.verifyTOTP({
        body: { code: totp(mfaSecret), trustDevice: false },
        headers: headers(jar),
        asResponse: true,
      });
      assert.equal(verified.status, 200);
      jar.absorb(verified);
      assert.equal((await requireStaff(headers(jar))).user.id, ownerId);
    },
  );
  await t.test(
    "a pre-enrollment session cannot inherit MFA proof or retrieve the setup secret",
    async () => {
      await assert.rejects(
        requireStaff(headers(otherPendingSession)),
        (error) => (error as { code: string }).code === "mfa",
      );
      const wrongCode = String(
        (Number(totp(mfaSecret)) + 1) % 1000000,
      ).padStart(6, "0");
      const wrong = await auth.api.verifyTOTP({
        body: { code: wrongCode, trustDevice: false },
        headers: headers(otherPendingSession),
        asResponse: true,
      });
      assert.equal(wrong.status, 401);
      await assert.rejects(requireStaff(headers(otherPendingSession)));
      const blocked = headers(otherPendingSession);
      blocked.set("content-type", "application/json");
      blocked.set("x-identity-path", "/api/auth/two-factor/get-totp-uri");
      const denied = await authEndpoint(
        new Request(
          "https://admin.identity.test/api/auth/two-factor/get-totp-uri",
          {
            method: "POST",
            headers: blocked,
            body: JSON.stringify({ password }),
          },
        ),
        { params: Promise.resolve({ all: ["two-factor", "get-totp-uri"] }) },
      );
      assert.equal(denied.status, 403);
    },
  );
  await t.test(
    "logout revokes the session and login requires the second factor",
    async () => {
      const old = jar.header;
      const response = await auth.api.signOut({
        headers: headers(jar),
        asResponse: true,
      });
      assert.equal(response.status, 200);
      jar.absorb(response);
      const replay = headers();
      replay.set("cookie", old);
      await assert.rejects(requireStaff(replay));
      const signin = await signIn(email);
      assert.equal(signin.status, 200);
      jar.absorb(signin);
      assert.equal((await signin.json()).twoFactorRedirect, true);
      await assert.rejects(requireStaff(headers(jar)));
      const wrong = await auth.api.verifyTOTP({
        body: { code: "000000", trustDevice: false },
        headers: headers(jar),
        asResponse: true,
      });
      assert.equal(wrong.status, 401);
      const verified = await auth.api.verifyBackupCode({
        body: { code: recoveryCode, trustDevice: false },
        headers: headers(jar),
        asResponse: true,
      });
      assert.equal(verified.status, 200);
      jar.absorb(verified);
      assert.equal((await requireStaff(headers(jar))).user.id, ownerId);
    },
  );
  await t.test(
    "used MFA recovery codes cannot authenticate a later challenge",
    async () => {
      jar.absorb(
        await auth.api.signOut({ headers: headers(jar), asResponse: true }),
      );
      jar.absorb(await signIn(email));
      const replay = await auth.api.verifyBackupCode({
        body: { code: recoveryCode, trustDevice: false },
        headers: headers(jar),
        asResponse: true,
      });
      assert.equal(replay.status, 401);
      await assert.rejects(requireStaff(headers(jar)));
      const restored = await auth.api.verifyTOTP({
        body: { code: totp(mfaSecret), trustDevice: false },
        headers: headers(jar),
        asResponse: true,
      });
      assert.equal(restored.status, 200);
      jar.absorb(restored);
    },
  );
  const writerEmail = `writer-${randomUUID()}@identity.test`;
  let inviteToken = "";
  await t.test(
    "invitations accept once, require email verification and assign exact roles",
    async () => {
      await createInvitation(writerEmail, ["writer"], ownerId);
      inviteToken = fragmentToken(
        await emailText(writerEmail, "Your editorial studio invitation"),
      );
      await acceptInvitation({
        token: inviteToken,
        name: "Invited Writer",
        password,
      });
      await assert.rejects(
        acceptInvitation({ token: inviteToken, name: "Replay", password }),
      );
      const [writer] = await db
        .select()
        .from(schema.user)
        .where(eq(schema.user.email, writerEmail));
      writerId = writer.id;
      assert.deepEqual(
        (await staffPrivileges(writerId)).roles.map((role) => role.id),
        ["writer"],
      );
      assert.equal((await signIn(writerEmail)).status, 403);
      await verifyEmail(writerEmail);
    },
  );
  await t.test(
    "expired and malformed invitations cannot create an account",
    async () => {
      const expiredEmail = `expired-${randomUUID()}@identity.test`;
      await createInvitation(expiredEmail, ["writer"], ownerId);
      const token = fragmentToken(
        await emailText(expiredEmail, "Your editorial studio invitation"),
      );
      await db
        .update(schema.invitation)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(schema.invitation.email, expiredEmail));
      await assert.rejects(
        acceptInvitation({ token, name: "Expired", password }),
      );
      await assert.rejects(
        acceptInvitation({ token: "malformed", name: "Invalid", password }),
      );
      assert.equal(
        (
          await db
            .select()
            .from(schema.user)
            .where(eq(schema.user.email, expiredEmail))
        ).length,
        0,
      );
    },
  );
  await t.test(
    "role escalation and final-owner demotion/suspension are denied",
    async () => {
      await assert.rejects(setStaffRoles(writerId, writerId, ["owner"]));
      await assert.rejects(setStaffRoles(ownerId, ownerId, ["administrator"]));
      await assert.rejects(setSuspended(ownerId, ownerId, true));
      await assert.rejects(
        runtime.query(
          "DELETE FROM staff_user_role WHERE user_id=$1 AND role_id='owner'",
          [ownerId],
        ),
      );
      await assert.rejects(
        runtime.query("UPDATE staff_user SET suspended=true WHERE id=$1", [
          ownerId,
        ]),
      );
      const adminEmail = `administrator-${randomUUID()}@identity.test`;
      await createInvitation(adminEmail, ["administrator"], ownerId);
      const token = fragmentToken(
        await emailText(adminEmail, "Your editorial studio invitation"),
      );
      await acceptInvitation({ token, name: "Administrator", password });
      administratorId = (
        await db
          .select()
          .from(schema.user)
          .where(eq(schema.user.email, adminEmail))
      )[0].id;
      await assert.rejects(setStaffRoles(administratorId, writerId, ["owner"]));
      await assert.rejects(setSuspended(administratorId, ownerId, true));
      await assert.rejects(
        createCustomRole(administratorId, {
          name: "Escalating role",
          permissions: ["owners.manage"],
        }),
      );
      await createCustomRole(ownerId, {
        name: "Custom writing role",
        permissions: ["studio.access", "articles.edit-own"],
      });
      assert.equal(
        (
          await db
            .select()
            .from(schema.role)
            .where(eq(schema.role.name, "Custom writing role"))
        ).length,
        1,
      );
    },
  );
  await t.test(
    "suspended accounts and revoked/expired sessions are denied immediately",
    async () => {
      await setSuspended(ownerId, writerId, true);
      assert.equal((await signIn(writerEmail)).status, 403);
      await setSuspended(ownerId, writerId, false);
      assert.equal((await signIn(writerEmail)).status, 200);
      await revokeStaffSessions(ownerId, ownerId);
      await assert.rejects(requireStaff(headers(jar)));
      const signin = await signIn(email);
      jar.absorb(signin);
      const verified = await auth.api.verifyTOTP({
        body: { code: totp(mfaSecret), trustDevice: false },
        headers: headers(jar),
        asResponse: true,
      });
      jar.absorb(verified);
      await db
        .update(schema.session)
        .set({ expiresAt: new Date(Date.now() - 1000) })
        .where(eq(schema.session.userId, ownerId));
      await assert.rejects(requireStaff(headers(jar)));
    },
  );
  await t.test(
    "concurrent owner demotions preserve a verified MFA-enabled owner",
    async () => {
      const secondEmail = `second-owner-${randomUUID()}@identity.test`;
      await createInvitation(secondEmail, ["owner"], ownerId);
      const token = fragmentToken(
        await emailText(secondEmail, "Your editorial studio invitation"),
      );
      await acceptInvitation({ token, name: "Second Owner", password });
      const secondId = (
        await db
          .select()
          .from(schema.user)
          .where(eq(schema.user.email, secondEmail))
      )[0].id;
      await assert.rejects(
        setStaffRoles(ownerId, ownerId, ["writer"]),
        "An unverified replacement must not permit lockout",
      );
      await verifyEmail(secondEmail);
      const secondJar = new CookieJar();
      secondJar.absorb(await signIn(secondEmail));
      const enrollment = await auth.api.enableTwoFactor({
        body: { password },
        headers: headers(secondJar),
        asResponse: true,
      });
      secondJar.absorb(enrollment);
      const details = (await enrollment.json()) as { totpURI: string };
      const code = totp(new URL(details.totpURI).searchParams.get("secret")!);
      const verified = await auth.api.verifyTOTP({
        body: { code, trustDevice: false },
        headers: headers(secondJar),
        asResponse: true,
      });
      assert.equal(verified.status, 200);
      const results = await Promise.allSettled([
        setStaffRoles(ownerId, ownerId, ["writer"]),
        setStaffRoles(secondId, secondId, ["writer"]),
      ]);
      assert.equal(
        results.filter((result) => result.status === "fulfilled").length,
        1,
      );
      const owner = (await staffPrivileges(ownerId)).roles.some(
        (role) => role.id === "owner",
      )
        ? ownerId
        : secondId;
      if (owner !== ownerId) await setStaffRoles(owner, ownerId, ["owner"]);
      await setStaffRoles(ownerId, secondId, ["writer"]);
    },
  );
  await t.test(
    "database rate limiter bounds concurrent requests atomically",
    async () => {
      const results = await Promise.all(
        Array.from({ length: 12 }, () =>
          checkRateLimit(headers(), `isolated-${ownerId}`, 3, 60),
        ),
      );
      assert.equal(results.filter(Boolean).length, 3);
    },
  );
  await t.test(
    "password reset completes once, expires safely and revokes prior sessions",
    async () => {
      await auth.api.requestPasswordReset({ body: { email: writerEmail } });
      const resetToken = fragmentToken(
        await emailText(writerEmail, "Reset your staff password"),
      );
      await auth.api.resetPassword({
        body: { token: resetToken, newPassword: password + "-changed" },
      });
      await assert.rejects(
        auth.api.resetPassword({
          body: { token: resetToken, newPassword: password },
        }),
      );
      assert.equal((await signIn(writerEmail, password)).status, 401);
      assert.equal(
        (await signIn(writerEmail, password + "-changed")).status,
        200,
      );
      await auth.api.requestPasswordReset({ body: { email } });
      const expiredToken = fragmentToken(
        await emailText(email, "Reset your staff password"),
      );
      await db
        .update(schema.verification)
        .set({ expiresAt: new Date(Date.now() - 1000) });
      await assert.rejects(
        auth.api.resetPassword({
          body: { token: expiredToken, newPassword: password },
        }),
      );
    },
  );
  await t.test(
    "audit is persisted and contains no submitted secrets or tokens",
    async () => {
      const entries = await db.select().from(schema.audit);
      const events = new Set(entries.map((entry) => entry.event));
      for (const event of [
        "owner.bootstrapped",
        "staff.created",
        "invitation.created",
        "invitation.accepted",
        "authentication.failed",
        "password.reset_completed",
        "session.revoked",
        "staff.suspended",
        "staff.reactivated",
        "role.created",
      ])
        assert(events.has(event), event);
      const serialized = JSON.stringify(entries);
      for (const secret of [password, inviteToken, mfaSecret, recoveryCode])
        assert(!serialized.includes(secret));
      assert(
        (
          await db.execute(
            sql`SELECT count(*) FROM drizzle.__drizzle_migrations`,
          )
        ).rows.length > 0,
      );
    },
  );
  await t.test(
    "local path-mode sessions use explicit local cookie scope, not production claims",
    async () => {
      const original = {
        ADMIN_ORIGIN: process.env.ADMIN_ORIGIN,
        PUBLIC_ORIGIN: process.env.PUBLIC_ORIGIN,
        ADMIN_ROUTING_MODE: process.env.ADMIN_ROUTING_MODE,
      };
      try {
        Object.assign(process.env, {
          ADMIN_ORIGIN: "http://localhost:3000",
          PUBLIC_ORIGIN: "http://localhost:3000",
          ADMIN_ROUTING_MODE: "path",
        });
        const response = await makeAuth().api.signInEmail({
          body: { email: writerEmail, password: password + "-changed" },
          headers: new Headers({ origin: "http://localhost:3000" }),
          asResponse: true,
        });
        assert.equal(response.status, 200);
        const cookie = response.headers
          .getSetCookie()
          .find((value) => value.startsWith("local-staff.session_token="));
        assert(
          Boolean(
            cookie &&
            /; Path=\/admin/i.test(cookie) &&
            /; HttpOnly/i.test(cookie) &&
            !/; Secure/i.test(cookie) &&
            !/; Domain=/i.test(cookie),
          ),
        );
      } finally {
        Object.assign(process.env, original);
      }
    },
  );
  await t.test(
    "workspace queries enforce permissions and bound staff search, role and pagination",
    async () => {
      jar.absorb(await signIn(email));
      jar.absorb(
        await auth.api.verifyTOTP({
          headers: headers(jar),
          body: { code: totp(mfaSecret), trustDevice: false },
          asResponse: true,
        }),
      );
      const overview = await loadWorkspace(headers(jar), "home");
      assert(overview.stats.length >= 2);
      const first = await loadWorkspace(headers(jar), "staff", {
        q: email,
        role: "owner",
        sort: "email",
      });
      assert.equal(first.total, 1);
      assert.equal(first.staff[0].id, ownerId);
      assert(!JSON.stringify(first).includes(mfaSecret));
      const second = await loadWorkspace(headers(jar), "staff", { page: 2 });
      assert.equal(second.staff.length, 0);
      await db.insert(schema.user).values(
        Array.from({ length: 25 }, (_, i) => ({
          id: randomUUID(),
          email: `pagination-${i}@identity.test`,
          name: `Pagination fixture ${String(i).padStart(2, "0")}`,
        })),
      );
      const pages = await loadWorkspace(headers(jar), "staff", {
        q: "pagination-",
        page: 2,
        sort: "email",
      });
      assert.equal(pages.total, 25);
      assert.equal(pages.staff.length, 5);
      const alphabetical = pages.staff.map((row) => row.email);
      assert.deepEqual(alphabetical, [...alphabetical].sort());
      assert.equal(
        (await loadWorkspace(headers(jar), "staff", { q: "%' OR 1=1 --" }))
          .total,
        0,
      );
      await assert.rejects(loadWorkspace(headers(jar), "staff", { page: -1 }));
      await assert.rejects(loadWorkspace(headers(), "staff"));
      const writerJar = new CookieJar();
      writerJar.absorb(await signIn(writerEmail, password + "-changed"));
      await assert.rejects(loadWorkspace(headers(writerJar), "staff"));
      await assert.rejects(loadWorkspace(headers(writerJar), "audit"));
    },
  );
  await t.test(
    "invitation resend rotates old token and revocation denies acceptance",
    async () => {
      const recipient = `rotation-${randomUUID()}@identity.test`;
      await createInvitation(recipient, ["writer"], ownerId);
      const first = fragmentToken(
        await emailText(recipient, "Your editorial studio invitation"),
      );
      const [invite] = await db
        .select()
        .from(schema.invitation)
        .where(eq(schema.invitation.email, recipient));
      await manageInvitation(ownerId, invite.id, "resend");
      await assert.rejects(
        acceptInvitation({ token: first, name: "Replay Writer", password }),
      );
      const replacement = fragmentToken(
        await emailText(recipient, "Your editorial studio invitation"),
      );
      assert.notEqual(replacement, first);
      await manageInvitation(ownerId, invite.id, "revoke");
      await assert.rejects(
        acceptInvitation({
          token: replacement,
          name: "Revoked Writer",
          password,
        }),
      );
      await assert.rejects(manageInvitation(writerId, invite.id, "resend"));
    },
  );
  await t.test(
    "custom roles update safely, reject protected edits and revoke assigned sessions",
    async () => {
      const name = "Custom " + randomUUID();
      await createCustomRole(ownerId, { name, permissions: ["studio.access"] });
      const [custom] = await db
        .select()
        .from(schema.role)
        .where(eq(schema.role.name, name));
      await setStaffRoles(ownerId, writerId, ["writer", custom.id]);
      await manageCustomRole(ownerId, custom.id, {
        action: "update",
        name,
        description: "Scoped access",
        permissions: ["studio.access", "articles.create"],
      });
      assert.equal(
        (
          await db
            .select()
            .from(schema.session)
            .where(eq(schema.session.userId, writerId))
        ).length,
        0,
      );
      await assert.rejects(
        manageCustomRole(ownerId, custom.id, { action: "delete" }),
      );
      await assert.rejects(
        manageCustomRole(administratorId, custom.id, {
          action: "update",
          name,
          description: "",
          permissions: ["owners.manage"],
        }),
      );
      await assert.rejects(
        manageCustomRole(ownerId, "owner", { action: "delete" }),
      );
      await setStaffRoles(ownerId, writerId, ["writer"]);
      await manageCustomRole(ownerId, custom.id, { action: "delete" });
    },
  );
  await t.test(
    "account profile is allowlisted, own sessions never expose tokens, and stale security actions fail",
    async () => {
      await manageAccount(headers(jar), {
        action: "profile",
        name: "Updated Owner",
      });
      await assert.rejects(
        manageAccount(headers(jar), {
          action: "profile",
          name: "Owner",
          suspended: false,
        }),
      );
      const account = await loadWorkspace(headers(jar), "account");
      assert.equal(account.profile.name, "Updated Owner");
      assert(account.sessions.some((s) => s.current));
      assert(account.sessions.every((s) => !("token" in s)));
      const other = await signIn(email);
      assert.equal(other.status, 200);
      await manageAccount(headers(jar), { action: "revoke-others" });
      assert.equal(
        (
          await db
            .select()
            .from(schema.verification)
            .where(eq(schema.verification.value, ownerId))
        ).length,
        0,
      );
      assert.equal(
        (
          await db
            .select()
            .from(schema.session)
            .where(eq(schema.session.userId, ownerId))
        ).length,
        1,
      );
      await db
        .update(schema.session)
        .set({ createdAt: new Date(Date.now() - 16 * 60 * 1000) })
        .where(eq(schema.session.userId, ownerId));
      await assert.rejects(
        manageAccount(headers(jar), { action: "revoke-others" }),
      );
    },
  );
  await t.test("audit display uses a strict metadata allowlist", async () => {
    assert.deepEqual(
      sanitizedAuditMetadata({
        count: 2,
        password,
        token: "secret",
        recoveryCodes: "secret",
        environment: "secret",
        affectedSessions: 1,
        resourceId: writerId,
      }),
      { count: 2, affectedSessions: 1, resourceId: writerId },
    );
    const result = await loadWorkspace(headers(jar), "audit", {
      q: "profile.updated",
      from: "2020-01-01",
      to: "2099-12-31",
    });
    assert(result.activity.some((event) => event.event === "profile.updated"));
  });
  // Provisioning context must remain false outside controlled transactions.
  assert.equal(provisioning.getStore(), undefined);
});
