import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { twoFactor } from "better-auth/plugins";
import { eq } from "drizzle-orm";
import { identityConfig, adminURL } from "../../lib/identity-config";
import { db, type IdentityDb } from "./db";
import * as schema from "./schema";
import { recordAudit } from "./audit";
import { sendIdentityEmail } from "./email";

export const provisioning = new AsyncLocalStorage<boolean>();

export function makeAuth(database: IdentityDb = db) {
  const config = identityConfig();
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret || secret.length < 64)
    throw new Error("Authentication secret unavailable");
  return betterAuth({
    appName: config.name,
    secret,
    baseURL: config.adminOrigin,
    basePath: config.authPath,
    trustedOrigins: [config.adminOrigin],
    database: drizzleAdapter(database, {
      provider: "pg",
      schema,
      transaction: false,
    }),
    advanced: {
      // Disable automatic __Secure- naming only. Explicit attributes below still
      // require Secure over HTTPS, allowing the stronger __Host- cookie prefix.
      useSecureCookies: false,
      cookiePrefix: config.secure ? "__Host-staff" : "local-staff",
      defaultCookieAttributes: {
        httpOnly: true,
        secure: config.secure,
        sameSite: "lax",
        path: config.mode === "path" ? "/admin" : "/",
      },
      crossSubDomainCookies: { enabled: false },
      database: { generateId: () => randomUUID() },
    },
    logger: { disabled: true },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 14,
      maxPasswordLength: 128,
      autoSignIn: false,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, token }) =>
        sendIdentityEmail(
          user.email,
          "Reset your staff password",
          `Reset your password using this one-time link:\n${adminURL("/reset-password")}#token=${token}\nIf you did not request this, ignore this email.`,
        ),
      onPasswordReset: async ({ user }) => {
        await database
          .delete(schema.verification)
          .where(eq(schema.verification.value, user.id));
        await recordAudit(
          "password.reset_completed",
          user.id,
          user.id,
          database,
        );
        await sendIdentityEmail(
          user.email,
          "Staff password changed",
          "Your staff password was changed and existing sessions were revoked. Contact your platform owner if this was unexpected.",
        );
      },
      resetPasswordTokenExpiresIn: 1800,
    },
    emailVerification: {
      sendOnSignUp: false,
      sendOnSignIn: true,
      autoSignInAfterVerification: false,
      expiresIn: 3600,
      sendVerificationEmail: async ({ user, token }) =>
        sendIdentityEmail(
          user.email,
          "Verify your staff email",
          `Verify your staff email address:\n${adminURL("/verify-email")}#token=${token}`,
        ),
      afterEmailVerification: async (user) => {
        await recordAudit("email.verified", user.id, user.id, database);
      },
    },
    session: {
      additionalFields: {
        mfaVerified: {
          type: "boolean",
          defaultValue: false,
          input: false,
          returned: false,
        },
      },
      expiresIn: 28800,
      updateAge: 1800,
      freshAge: 900,
      cookieCache: { enabled: false },
    },
    user: {
      additionalFields: {
        suspended: { type: "boolean", defaultValue: false, input: false },
      },
      deleteUser: { enabled: false },
      changeEmail: { enabled: false },
    },
    rateLimit: { enabled: true, storage: "database", window: 60, max: 30 },
    plugins: [twoFactor({ issuer: config.name })],
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (
          ctx.path.startsWith("/sign-up") &&
          (ctx.request || !provisioning.getStore())
        )
          throw new APIError("FORBIDDEN", {
            message: "Staff registration requires an invitation",
          });
      }),
      after: createAuthMiddleware(async (ctx) => {
        const authenticated = ctx.context.newSession ?? ctx.context.session;
        if (
          [
            "/two-factor/verify-totp",
            "/two-factor/verify-backup-code",
          ].includes(ctx.path) &&
          !(ctx.context.returned instanceof APIError) &&
          authenticated?.session.id
        ) {
          await database
            .update(schema.session)
            .set({ mfaVerified: true })
            .where(eq(schema.session.id, authenticated.session.id));
        }
        if (
          ctx.path === "/sign-in/email" &&
          ctx.context.returned instanceof APIError
        )
          await recordAudit("authentication.failed", null, null, database);
        if (
          ctx.path.startsWith("/two-factor/") &&
          !(ctx.context.returned instanceof APIError)
        )
          await recordAudit(
            "mfa.operation_completed",
            authenticated?.user.id ?? null,
            authenticated?.user.id ?? null,
            database,
          );
      }),
    },
    databaseHooks: {
      user: {
        create: {
          before: async () => {
            if (!provisioning.getStore())
              throw new APIError("FORBIDDEN", {
                message: "Invitation required",
              });
          },
          after: async (user) =>
            recordAudit("staff.created", null, user.id, database),
        },
      },
      session: {
        create: {
          before: async (value) => {
            const [staff] = await database
              .select()
              .from(schema.user)
              .where(eq(schema.user.id, value.userId));
            if (!staff || staff.suspended)
              throw new APIError("FORBIDDEN", { message: "Unable to sign in" });
            return { data: { ...value, mfaVerified: false } };
          },
          after: async (value) =>
            recordAudit(
              "session.created",
              value.userId,
              value.userId,
              database,
            ),
        },
        delete: {
          after: async (value) =>
            recordAudit(
              "session.revoked",
              value.userId,
              value.userId,
              database,
            ),
        },
      },
    },
  });
}

let instance: ReturnType<typeof makeAuth> | undefined;
export function getAuth() {
  return (instance ??= makeAuth());
}
export async function sendVerification(email: string) {
  await getAuth().api.sendVerificationEmail({
    body: { email, callbackURL: adminURL("/verify-email") },
  });
}
