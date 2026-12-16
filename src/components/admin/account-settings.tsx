"use client";
import { useState, type KeyboardEvent } from "react";
import { Eye, EyeOff, ShieldCheck, Monitor, LockKeyhole } from "lucide-react";
import type { WorkspaceProps, Command } from "./workspace";
import { Dialog, Field, PageHeader, Status } from "./primitives";
import { useTheme, usePreference } from "./preferences";
import { workspacePath } from "@/lib/admin-navigation";

export function AccountSettings({
  data,
  prefix,
  command,
}: WorkspaceProps & { command: Command }) {
  const [tab, setTab] = useState("profile");
  const [visible, setVisible] = useState(false);
  const [confirm, setConfirm] = useState<{ id?: string } | null>(null);
  const [backupCodes, setBackupCodes] = useState<string[] | null>(null);
  const { preference, setPreference } = useTheme();
  const [sidebar, setSidebar] = usePreference("studio-sidebar", "expanded");
  const path = (value: string) => workspacePath(prefix, value);
  function tabKeys(event: KeyboardEvent<HTMLButtonElement>) {
    const tabs = ["profile", "security", "preferences"];
    const index = tabs.indexOf(tab);
    const next =
      event.key === "ArrowRight"
        ? tabs[(index + 1) % 3]
        : event.key === "ArrowLeft"
          ? tabs[(index + 2) % 3]
          : event.key === "Home"
            ? tabs[0]
            : event.key === "End"
              ? tabs[2]
              : null;
    if (next) {
      event.preventDefault();
      setTab(next);
      document.getElementById("tab-" + next)?.focus();
    }
  }
  return (
    <>
      <PageHeader
        eyebrow="Personal workspace"
        title="Your account. Your peace of mind."
        description="Keep your profile current and your access secure."
      />
      <div className="a-tabs" role="tablist" aria-label="Account settings">
        {["profile", "security", "preferences"].map((value) => (
          <button
            key={value}
            id={"tab-" + value}
            role="tab"
            aria-selected={tab === value}
            aria-controls={"panel-" + value}
            tabIndex={tab === value ? 0 : -1}
            onKeyDown={tabKeys}
            onClick={() => setTab(value)}
          >
            {value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </div>
      <section
        role="tabpanel"
        id={"panel-" + tab}
        aria-labelledby={"tab-" + tab}
        className="settings-content"
      >
        {tab === "profile" && (
          <section className="a-panel settings-panel">
            <div className="section-heading">
              <div>
                <h2>Profile details</h2>
                <p>Your name is shown to other authorized staff.</p>
              </div>
            </div>
            <form
              className="a-form"
              onSubmit={async (event) => {
                event.preventDefault();
                await command.send(
                  "account",
                  {
                    action: "profile",
                    name: new FormData(event.currentTarget).get("name"),
                  },
                  "Profile updated.",
                );
              }}
            >
              <Field label="Display name">
                <input
                  name="name"
                  minLength={2}
                  maxLength={80}
                  defaultValue={data.profile.name}
                  required
                  autoComplete="name"
                />
              </Field>
              <Field
                label="Email address"
                hint="Email changes require a separate verified-address workflow and are not available here."
              >
                <input
                  value={data.profile.email}
                  readOnly
                  type="email"
                  autoComplete="email"
                />
              </Field>
              <div className="profile-facts">
                <Status good>Email verified</Status>
                <span>{data.profile.roles.join(" · ")}</span>
                <span>
                  Joined{" "}
                  {new Date(data.profile.createdAt).toISOString().slice(0, 10)}
                </span>
              </div>
              <button className="a-button primary" disabled={command.busy}>
                Save profile
              </button>
            </form>
          </section>
        )}
        {tab === "preferences" && (
          <section className="a-panel settings-panel">
            <div className="section-heading">
              <div>
                <h2>Make the studio yours</h2>
                <p>
                  Only non-sensitive interface preferences are saved in this
                  browser.
                </p>
              </div>
            </div>
            <div className="a-form">
              <Field label="Appearance">
                <select
                  value={preference}
                  onChange={(e) => setPreference(e.target.value)}
                >
                  <option value="system">Use system preference</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </Field>
              <Field label="Desktop sidebar">
                <select
                  value={sidebar}
                  onChange={(e) => setSidebar(e.target.value)}
                >
                  <option value="expanded">Expanded</option>
                  <option value="compact">Compact icons</option>
                </select>
              </Field>
              <p className="a-muted">
                Preferences save automatically. Account and authentication data
                are never stored with these settings.
              </p>
            </div>
          </section>
        )}
        {tab === "security" && (
          <>
            <div className="settings-grid">
              <section className="a-panel settings-panel">
                <div className="section-heading">
                  <div>
                    <h2>Change password</h2>
                    <p>
                      Use at least 14 characters. Other sessions will be
                      revoked; sign in again after changing it.
                    </p>
                  </div>
                  <LockKeyhole size={20} />
                </div>
                <form
                  className="a-form"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const form = new FormData(e.currentTarget);
                    if (
                      await command.send(
                        "auth/change-password",
                        {
                          currentPassword: form.get("currentPassword"),
                          newPassword: form.get("newPassword"),
                          revokeOtherSessions: true,
                        },
                        "Password changed. Sign in again.",
                      )
                    ) {
                      await fetch(path("/api/auth/sign-out"), {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: "{}",
                      });
                      window.location.assign(path("/login"));
                    }
                  }}
                >
                  <Field label="Current password">
                    <input
                      name="currentPassword"
                      required
                      type={visible ? "text" : "password"}
                      autoComplete="current-password"
                      maxLength={128}
                    />
                  </Field>
                  <Field label="New password">
                    <input
                      name="newPassword"
                      required
                      type={visible ? "text" : "password"}
                      autoComplete="new-password"
                      minLength={14}
                      maxLength={128}
                    />
                  </Field>
                  <button
                    className="password-control"
                    type="button"
                    aria-pressed={visible}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff size={16} /> : <Eye size={16} />}{" "}
                    {visible ? "Hide passwords" : "Show passwords"}
                  </button>
                  <button className="a-button primary" disabled={command.busy}>
                    Change password
                  </button>
                </form>
              </section>
              <section className="a-panel settings-panel">
                <div className="section-heading">
                  <div>
                    <h2>Two-step verification</h2>
                    <p>
                      Required for staff access. Disabling MFA is unavailable.
                    </p>
                  </div>
                  <ShieldCheck size={21} />
                </div>
                <div className="a-form">
                  <Status good>Authenticator enabled</Status>
                  <p>
                    Regenerating recovery codes replaces every previous code.
                    Save the new codes privately; they will be shown once here.
                  </p>
                  <p className="a-muted">
                    Security actions require a session created within the last
                    15 minutes. If asked, sign out, sign in and verify MFA
                    again.
                  </p>
                  <form
                    className="a-form"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const form = new FormData(e.currentTarget);
                      const result = await command.send(
                        "auth/two-factor/generate-backup-codes",
                        { password: form.get("password") },
                        "Recovery codes regenerated.",
                      );
                      if (result?.backupCodes) {
                        e.currentTarget?.reset();
                        setBackupCodes(result.backupCodes);
                      }
                    }}
                  >
                    <Field label="Password to regenerate codes">
                      <input
                        type="password"
                        name="password"
                        required
                        autoComplete="current-password"
                        maxLength={128}
                      />
                    </Field>
                    <button className="a-button" disabled={command.busy}>
                      Regenerate recovery codes
                    </button>
                  </form>
                </div>
              </section>
            </div>
            <section className="a-panel sessions-panel">
              <div className="section-heading">
                <div>
                  <h2>Active sessions</h2>
                  <p>
                    Up to 50 current sessions, shown without session tokens or
                    IP addresses.
                  </p>
                </div>
                <button
                  className="a-button"
                  disabled={
                    command.busy || !data.sessions.some((s) => !s.current)
                  }
                  onClick={() => setConfirm({})}
                >
                  Revoke other sessions
                </button>
              </div>
              <ul className="sessions-list">
                {data.sessions.map((item) => (
                  <li key={item.id}>
                    <Monitor size={20} aria-hidden="true" />
                    <div>
                      <strong>
                        {item.current ? "This session" : "Another session"}
                      </strong>
                      <p>{item.device}</p>
                      <small>
                        Started{" "}
                        {new Date(item.createdAt)
                          .toISOString()
                          .replace("T", " ")
                          .slice(0, 16)}{" "}
                        UTC · Expires{" "}
                        {new Date(item.expiresAt).toISOString().slice(0, 10)}
                      </small>
                    </div>
                    {item.current ? (
                      <Status good>Current</Status>
                    ) : (
                      <button
                        className="a-button"
                        disabled={command.busy}
                        onClick={() => setConfirm({ id: item.id })}
                      >
                        Revoke session
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
      </section>
      {confirm && (
        <Dialog title="Revoke session access?" onClose={() => setConfirm(null)}>
          <div className="a-form">
            <p>
              {confirm.id
                ? "This device will need to sign in and verify MFA again."
                : "Every other session will be revoked. This session stays signed in."}
            </p>
            {command.error && <p role="alert">{command.error}</p>}
            <button
              className="a-button primary"
              disabled={command.busy}
              onClick={async () => {
                if (
                  await command.send(
                    "account",
                    confirm.id
                      ? { action: "revoke-session", id: confirm.id }
                      : { action: "revoke-others" },
                    "Session access revoked.",
                  )
                )
                  setConfirm(null);
              }}
            >
              Confirm revocation
            </button>
          </div>
        </Dialog>
      )}
      {backupCodes && (
        <Dialog
          title="Save your recovery codes"
          onClose={() => setBackupCodes(null)}
        >
          <div className="a-form">
            <p>
              Each code works once. Store these privately. Closing this dialog
              clears them from this screen.
            </p>
            <ul className="recovery-list">
              {backupCodes.map((code) => (
                <li key={code}>
                  <code>{code}</code>
                </li>
              ))}
            </ul>
            <button
              className="a-button primary"
              onClick={() => setBackupCodes(null)}
            >
              I saved my codes
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
