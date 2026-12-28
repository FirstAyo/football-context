"use client";

import { useState, useSyncExternalStore } from "react";
import {
  ArrowUpRight,
  Eye,
  EyeOff,
  Sun,
  Moon,
  ShieldCheck,
  ArrowLeft,
  LogOut,
} from "lucide-react";

type Props = {
  screen: string;
  name: string;
  prefix: string;
  authPath: string;
  profile?: { name: string; email: string; roles: string[] };
  reason?: string;
};

const content: Record<
  string,
  { eyebrow: string; title: string; description: string }
> = {
  login: {
    eyebrow: "Welcome to the studio",
    title: "Your perspective starts here.",
    description: "Sign in to your staff account to continue.",
  },
  "forgot-password": {
    eyebrow: "Account recovery",
    title: "Let’s get you back in.",
    description:
      "We’ll send recovery instructions if an eligible account exists.",
  },
  "reset-password": {
    eyebrow: "A fresh start",
    title: "Set a new password.",
    description: "Choose a unique password with at least 14 characters.",
  },
  "verify-email": {
    eyebrow: "One more step",
    title: "Verify your email.",
    description:
      "Confirm this is your email address before entering the studio.",
  },
  "accept-invitation": {
    eyebrow: "An independent perspective",
    title: "You’re invited to the studio.",
    description: "Create your staff account using your personal invitation.",
  },
  mfa: {
    eyebrow: "Protect your perspective",
    title: "Secure your account.",
    description: "Use an authenticator app to protect your staff account.",
  },
  "mfa-verify": {
    eyebrow: "Two-step verification",
    title: "A moment for security.",
    description:
      "Enter the current code from your authenticator app, or use a recovery code.",
  },
  unauthorized: {
    eyebrow: "Sign-in required",
    title: "This space is for staff.",
    description: "Please sign in with your invited staff account.",
  },
  "access-denied": {
    eyebrow: "Access restricted",
    title: "Permission is required.",
    description:
      "Your account cannot access this area. Contact your platform owner.",
  },
  "expired-session": {
    eyebrow: "Session ended",
    title: "Welcome back.",
    description: "Your session is no longer valid. Sign in again to continue.",
  },
  "invalid-invitation": {
    eyebrow: "Invitation unavailable",
    title: "Let’s find your way in.",
    description:
      "This invitation is invalid, expired or already used. Ask your platform owner for a new invitation.",
  },
};

function subscribeTheme(callback: () => void) {
  window.addEventListener("studio-theme", callback);
  window.addEventListener("studio-preference", callback);
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", callback);
  return () => {
    window.removeEventListener("studio-theme", callback);
    window.removeEventListener("studio-preference", callback);
    media.removeEventListener("change", callback);
  };
}
function readTheme() {
  let value: string | null = null;
  try {
    value = localStorage.getItem("studio-theme");
  } catch {
    /* Optional preference. */
  }
  return value === "dark" || value === "light"
    ? value
    : window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
}
function subscribeToken(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}
function readToken() {
  return new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
}
const subscribeHydration = () => () => {};
const isHydrated = () => true;
const isServerSnapshot = () => false;

export function AuthScreen({
  screen,
  name,
  prefix,
  authPath,
  profile,
  reason,
}: Props) {
  const theme = useSyncExternalStore(subscribeTheme, readTheme, () => "light");
  const token = useSyncExternalStore(subscribeToken, readToken, () => "");
  const ready = useSyncExternalStore(
    subscribeHydration,
    isHydrated,
    isServerSnapshot,
  );
  function setToken(value: string) {
    if (!value) {
      history.replaceState(
        null,
        "",
        window.location.pathname + window.location.search,
      );
      window.dispatchEvent(new Event("hashchange"));
    }
  }
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [totpURI, setTotpURI] = useState("");
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [enrolling, setEnrolling] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const path = (value: string) => prefix + value;
  const copy = content[screen] ?? {
    eyebrow: "Identity foundation",
    title: "You’re in the studio.",
    description:
      "Your staff identity is active. The full workspace will arrive in Phase 03.",
  };

  async function request(endpoint: string, body: Record<string, unknown>) {
    const response = await fetch(endpoint, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok)
      throw new Error(
        response.status === 429
          ? "Too many attempts. Please wait a minute and try again."
          : "We couldn’t complete that request. Check your details, email verification or invitation, then try again.",
      );
    return result;
  }

  async function submit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    try {
      switch (screen) {
        case "login": {
          const result = await request(authPath + "/sign-in/email", {
            email,
            password,
            rememberMe: false,
          });
          window.location.assign(
            path(result.twoFactorRedirect ? "/mfa-verify" : "/"),
          );
          break;
        }
        case "forgot-password":
          await request(authPath + "/request-password-reset", {
            email,
            redirectTo: window.location.origin + path("/reset-password"),
          });
          setMessage(
            "If an eligible account exists, recovery instructions have been sent. Check your inbox.",
          );
          break;
        case "reset-password":
          if (!token)
            throw new Error(
              "This recovery link is missing or expired. Request a new one.",
            );
          await request(authPath + "/reset-password", {
            token,
            newPassword: password,
          });
          setToken("");
          setMessage(
            "Password updated. Existing sessions were revoked. You can now sign in.",
          );
          break;
        case "accept-invitation":
          if (!token)
            throw new Error(
              "This invitation is missing, expired or already used. Ask your platform owner for a new invitation.",
            );
          await request(path("/api/invitations/accept"), {
            token,
            name: String(form.get("name")),
            password,
          });
          setToken("");
          setMessage(
            "Account created. Check your email to verify your address before signing in.",
          );
          break;
        case "verify-email":
          if (token) {
            await request(path("/api/verify"), { token });
            setToken("");
            setMessage("Email verified. You can now sign in.");
          } else {
            await request(authPath + "/send-verification-email", {
              email,
              callbackURL: window.location.origin + path("/verify-email"),
            });
            setMessage(
              "If an eligible account exists, verification instructions have been sent.",
            );
          }
          break;
        case "mfa":
          if (!enrolling) {
            const result = await request(authPath + "/two-factor/enable", {
              password,
            });
            setTotpURI(String(result.totpURI));
            setBackupCodes(result.backupCodes ?? []);
            setEnrolling(true);
            setMessage(
              "Add the setup key to your authenticator and store the recovery codes safely. Then verify a code.",
            );
          } else {
            await request(authPath + "/two-factor/verify-totp", {
              code: String(form.get("code")),
              trustDevice: false,
            });
            window.location.assign(path("/"));
          }
          break;
        case "mfa-verify":
          await request(
            authPath +
              (recovery
                ? "/two-factor/verify-backup-code"
                : "/two-factor/verify-totp"),
            { code: String(form.get("code")), trustDevice: false },
          );
          window.location.assign(path("/"));
          break;
      }
    } catch (caught) {
      setError(
        screen === "accept-invitation"
          ? "Unable to accept this invitation. It may be invalid, expired or already used. Ask your platform owner for a new invitation."
          : screen === "reset-password"
            ? "Unable to reset your password. This recovery link may be invalid, expired or already used. Request a new link."
            : caught instanceof Error
              ? caught.message
              : "Unable to complete request.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    setError("");
    try {
      await request(authPath + "/sign-out", {});
      window.location.assign(path("/login"));
    } catch {
      setError("Could not sign out. Please try again.");
      setBusy(false);
    }
  }
  const forms = [
    "login",
    "forgot-password",
    "reset-password",
    "accept-invitation",
    "verify-email",
    "mfa",
    "mfa-verify",
  ];
  const needsPassword =
    ["login", "reset-password", "accept-invitation"].includes(screen) ||
    (screen === "mfa" && !enrolling);
  const needsEmail =
    ["login", "forgot-password"].includes(screen) ||
    (screen === "verify-email" && !token);
  return (
    <div className="studio" data-theme={theme}>
      <header className="studio-header">
        <a href={path("/login")} className="studio-brand">
          <span className="studio-mark" aria-hidden="true">
            {name
              .split(/\s+/)
              .map((word) => word[0])
              .slice(0, 2)
              .join("")}
          </span>
          <span>
            {name}
            <small>Editorial studio</small>
          </span>
        </a>
        <button
          className="icon-button"
          type="button"
          aria-label={`Use ${theme === "light" ? "dark" : "light"} appearance`}
          onClick={() => {
            localStorage.setItem(
              "studio-theme",
              theme === "light" ? "dark" : "light",
            );
            window.dispatchEvent(new Event("studio-theme"));
          }}
        >
          {theme === "light" ? (
            <Moon size={19} aria-hidden="true" />
          ) : (
            <Sun size={19} aria-hidden="true" />
          )}
        </button>
      </header>
      <main id="main" tabIndex={-1} className="studio-main">
        <aside className="studio-story" aria-label="Studio purpose">
          <span className="studio-kicker">
            An independent football publication
          </span>
          <h2>
            Good stories
            <br />
            start with
            <br />
            <em>perspective.</em>
          </h2>
          <p>
            Follow the game. Understand the detail.
            <br />
            Bring football into focus.
          </p>
          <div className="studio-orbit" aria-hidden="true">
            <span />
            <span />
            <span />
          </div>
          <span className="studio-story-note">
            <ShieldCheck size={16} aria-hidden="true" /> A private workspace for
            your editorial team
          </span>
        </aside>
        <section className="studio-panel" aria-labelledby="auth-title">
          <div className="auth-card">
            <p className="studio-kicker">{copy.eyebrow}</p>
            <h1 id="auth-title">{copy.title}</h1>
            <p className="studio-description">{copy.description}</p>
            {reason && (
              <p className="auth-notice">
                Your session expired or sign-in is required. Please authenticate
                again.
              </p>
            )}
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
            {message && (
              <p className="auth-success" role="status">
                {message}
              </p>
            )}
            {profile && (
              <dl className="staff-profile">
                <dt>Name</dt>
                <dd>{profile.name}</dd>
                <dt>Email</dt>
                <dd>{profile.email}</dd>
                <dt>Roles</dt>
                <dd>{profile.roles.join(", ")}</dd>
              </dl>
            )}
            {forms.includes(screen) && (
              <form onSubmit={submit} method="post" aria-busy={busy || !ready}>
                <fieldset className="auth-fields" disabled={!ready}>
                  {screen === "accept-invitation" && (
                    <div className="field">
                      <label htmlFor="name">Your name</label>
                      <input
                        id="name"
                        name="name"
                        autoComplete="name"
                        required
                        minLength={2}
                        maxLength={80}
                      />
                    </div>
                  )}
                  {needsEmail && (
                    <div className="field">
                      <label htmlFor="email">Staff email</label>
                      <input
                        id="email"
                        name="email"
                        type="email"
                        autoComplete="username"
                        required
                        maxLength={254}
                        placeholder="you@example.com"
                      />
                    </div>
                  )}
                  {needsPassword && (
                    <div className="field">
                      <label htmlFor="password">
                        {screen === "reset-password"
                          ? "New password"
                          : "Password"}
                      </label>
                      <div className="password-field">
                        <input
                          id="password"
                          name="password"
                          type={visible ? "text" : "password"}
                          autoComplete={
                            ["login", "mfa"].includes(screen)
                              ? "current-password"
                              : "new-password"
                          }
                          required
                          minLength={screen === "login" ? 1 : 14}
                          maxLength={128}
                          aria-describedby="password-help"
                        />
                        <button
                          type="button"
                          aria-label={
                            visible ? "Hide password" : "Show password"
                          }
                          aria-pressed={visible}
                          onClick={() => setVisible(!visible)}
                        >
                          {visible ? (
                            <EyeOff size={18} aria-hidden="true" />
                          ) : (
                            <Eye size={18} aria-hidden="true" />
                          )}
                        </button>
                      </div>
                      <small id="password-help">
                        {["login", "mfa"].includes(screen)
                          ? "Use your staff account password."
                          : "At least 14 characters. Use a unique password."}
                      </small>
                    </div>
                  )}
                  {enrolling && (
                    <div className="mfa-setup">
                      <p>Add this setup key to your authenticator app:</p>
                      <code className="secret-key">
                        {new URL(totpURI).searchParams.get("secret")}
                      </code>
                      <p>Recovery codes — save these privately:</p>
                      <ul>
                        {backupCodes.map((code) => (
                          <li key={code}>
                            <code>{code}</code>
                          </li>
                        ))}
                      </ul>
                      <p>
                        Recovery codes are shown only during setup. Never share
                        them.
                      </p>
                    </div>
                  )}
                  {(screen === "mfa-verify" || enrolling) && (
                    <div className="field">
                      <label htmlFor="code">
                        {recovery ? "Recovery code" : "Authenticator code"}
                      </label>
                      <input
                        id="code"
                        name="code"
                        autoComplete="one-time-code"
                        inputMode={recovery ? "text" : "numeric"}
                        required
                        minLength={6}
                        maxLength={64}
                      />
                    </div>
                  )}
                  {screen === "login" && (
                    <div className="form-link">
                      <a href={path("/forgot-password")}>Forgot password?</a>
                    </div>
                  )}
                  <button
                    className="studio-primary"
                    disabled={busy}
                    type="submit"
                  >
                    {busy
                      ? "Please wait…"
                      : screen === "login"
                        ? "Sign in to the studio"
                        : screen === "forgot-password"
                          ? "Send recovery instructions"
                          : screen === "reset-password"
                            ? "Update password"
                            : screen === "accept-invitation"
                              ? "Accept invitation"
                              : screen === "verify-email"
                                ? token
                                  ? "Verify email address"
                                  : "Resend verification email"
                                : screen === "mfa" && !enrolling
                                  ? "Set up authenticator"
                                  : "Verify code"}
                    <ArrowUpRight size={18} aria-hidden="true" />
                  </button>
                </fieldset>
              </form>
            )}
            {screen === "mfa-verify" && (
              <button
                className="studio-text-button"
                type="button"
                onClick={() => setRecovery(!recovery)}
              >
                {recovery ? "Use authenticator code" : "Use a recovery code"}
              </button>
            )}
            {(profile || screen === "mfa") && (
              <button
                className="studio-secondary"
                disabled={busy}
                type="button"
                onClick={logout}
              >
                <LogOut size={17} aria-hidden="true" />
                Sign out
              </button>
            )}
            {screen !== "login" && screen !== "mfa" && !profile && (
              <a className="studio-back" href={path("/login")}>
                <ArrowLeft size={16} aria-hidden="true" />
                Back to sign in
              </a>
            )}
            {screen === "login" && (
              <p className="invitation-note">
                Staff access is invitation only.
                <br />
                Need access? Contact your platform owner.
                <br />
                <a href={path("/verify-email")}>Resend verification email</a>
              </p>
            )}
          </div>
          <p className="studio-footnote">
            <ShieldCheck size={14} aria-hidden="true" />
            Private staff access · No reader registration
          </p>
        </section>
      </main>
      <footer className="studio-footer">
        <span>Follow. Understand. Learn.</span>
        <span>Independent by design.</span>
      </footer>
    </div>
  );
}
