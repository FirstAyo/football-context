"use client";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  Users,
  Mail,
  ShieldCheck,
  ScrollText,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Menu as MenuIcon,
  LogOut,
  ArrowUpRight,
  ChevronDown,
  SunMoon,
  Command,
  FileText,
  CalendarDays,
  ClipboardList,
  ClipboardCheck,
  Clock3,
  Tags,
  FolderOpen,
  Library,
  BookOpen,
  UserRound,
  ListTree,
  Trophy,Shield,Swords,
} from "lucide-react";
import { visibleNavigation, workspacePath } from "@/lib/admin-navigation";
import type { WorkspaceData } from "@/server/admin/queries";
import { Dialog } from "./primitives";
import { usePreference, useTheme } from "./preferences";
import { clearEditorialRecovery } from "@/lib/editorial/recovery";
import { NotificationLink } from "../editorial/notification-link";
const icons = {
  competitions:Trophy,teams:Shield,seasons:CalendarDays,fixtures:Swords,
  calendar: CalendarDays,
  tasks: ClipboardList,
  review: ClipboardCheck,
  jobs: Clock3,
  overview: LayoutDashboard,
  staff: Users,
  invitations: Mail,
  roles: ShieldCheck,
  audit: ScrollText,
  account: Settings,
  articles: FileText,
  categories: ListTree,
  tags: Tags,
  series: Library,
  topics: BookOpen,
  authors: UserRound,
  media: FolderOpen,
};
export function AdminShell({
  data,
  name,
  prefix,
  authPath,
  children,
}: {
  data: Pick<WorkspaceData, "screen" | "detailId" | "profile" | "permissions">;
  name: string;
  prefix: string;
  authPath: string;
  children: ReactNode;
}) {
  const { theme, preference, setPreference } = useTheme();
  const [collapsed, setCollapsed] = usePreference("studio-sidebar", "expanded");
  const [groups, setGroups] = usePreference("studio-groups", "[]");
  let closed: string[] = [];
  try {
    const value = JSON.parse(groups);
    if (Array.isArray(value))
      closed = value.filter((v) => typeof v === "string");
  } catch {
    /* Ignore invalid optional preference. */
  }
  const [mobile, setMobile] = useState(false);
  const [error, setError] = useState("");
  const path = (value: string) => workspacePath(prefix, value);
  const current =
    data.screen === "home"
      ? "Overview"
      : data.screen === "account"
        ? "Account & Security"
        : data.screen === "roles"
          ? "Roles & Permissions"
          : data.screen === "audit"
            ? "Audit Logs"
            : data.screen[0].toUpperCase() + data.screen.slice(1);
  const initials = data.profile.name
    .split(/\s+/)
    .map((v) => v[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  async function logout() {
    try {
      const response = await fetch(authPath + "/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw new Error();
      clearEditorialRecovery();
      window.dispatchEvent(new Event("studio-logout"));
      if (typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("studio-session");
        channel.postMessage("signed-out");
        channel.close();
      }
      window.location.assign(path("/login"));
    } catch {
      setError("Sign out could not be completed. Please try again.");
    }
  }
  const navigation = (
    <nav aria-label="Administrative navigation">
      {visibleNavigation(data.permissions).map((group) => (
        <section className="nav-group" key={group.label}>
          <button
            className="nav-group-label"
            aria-expanded={!closed.includes(group.label)}
            onClick={() =>
              setGroups(
                JSON.stringify(
                  closed.includes(group.label)
                    ? closed.filter((v) => v !== group.label)
                    : [...closed, group.label],
                ),
              )
            }
          >
            {group.label}
            <ChevronDown size={13} />
          </button>
          {(!closed.includes(group.label) ||
            (collapsed === "compact" && !mobile)) &&
            group.items.map((item) => {
              const Icon = icons[item.icon as keyof typeof icons] ?? Settings;
              const active =
                item.path === "/"
                  ? data.screen === "home"
                  : item.path === "/" + data.screen;
              return (
                <a
                  key={item.path}
                  href={path(item.path!)}
                  aria-current={active ? "page" : undefined}
                  title={
                    collapsed === "compact" && !mobile ? item.label : undefined
                  }
                >
                  <Icon size={18} aria-hidden="true" />
                  <span>{item.label}</span>
                  {active && <span className="nav-dot" aria-hidden="true" />}
                </a>
              );
            })}
        </section>
      ))}
    </nav>
  );
  return (
    <div
      className="studio admin-workspace"
      data-theme={theme}
      data-sidebar={collapsed}
    >
      <aside className="a-sidebar">
        <a className="a-brand" href={path("/")}>
          <span className="a-brand-mark" aria-hidden="true">
            {name
              .split(/\s+/)
              .map((word) => word[0])
              .slice(0, 2)
              .join("")
              .toLowerCase()}
            <span />
          </span>
          <span>
            {name}
            <small>Editorial studio</small>
          </span>
        </a>
        <div className="a-workspace-label">
          <Command size={14} /> Independent by design
        </div>
        {navigation}
        <div className="sidebar-bottom">
          <span className="secure-caption">
            <ShieldCheck size={15} /> Protected workspace
          </span>
          <button
            className="sidebar-toggle"
            onClick={() =>
              setCollapsed(collapsed === "compact" ? "expanded" : "compact")
            }
            aria-label={
              collapsed === "compact" ? "Expand sidebar" : "Collapse sidebar"
            }
          >
            {collapsed === "compact" ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
            <span>Collapse sidebar</span>
          </button>
        </div>
      </aside>
      {mobile && (
        <Dialog
          title="Workspace navigation"
          drawer
          onClose={() => setMobile(false)}
        >
          {navigation}
        </Dialog>
      )}
      <div className="workspace-body">
        <header className="a-topbar">
          <button
            className="a-icon mobile-nav"
            onClick={() => setMobile(true)}
            aria-label="Open navigation"
          >
            <MenuIcon size={20} />
          </button>
          <nav aria-label="Breadcrumb">
            <ol>
              <li>
                <a href={path("/")}>Workspace</a>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{current}</li>
              {data.detailId && (
                <>
                  <li aria-hidden="true">/</li>
                  <li>Details</li>
                </>
              )}
            </ol>
          </nav>
          <div className="topbar-actions">
            <NotificationLink prefix={prefix} />
            <a className="account-shortcut" href={path("/account")}>
              <ShieldCheck size={15} /> MFA protected
            </a>
            <label className="theme-select">
              <SunMoon size={17} aria-hidden="true" />
              <span className="sr-only">Appearance</span>
              <select
                aria-label="Appearance"
                value={preference}
                onChange={(e) => setPreference(e.target.value)}
              >
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <details
              className="profile-menu"
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.currentTarget.removeAttribute("open");
                  e.currentTarget.querySelector("summary")?.focus();
                }
              }}
            >
              <summary aria-label={initials + ", Your profile menu"}>
                <span className="a-avatar">{initials}</span>
                <ChevronDown size={12} />
              </summary>
              <div className="menu-panel">
                <strong>{data.profile.name}</strong>
                <small>{data.profile.email}</small>
                <a href={path("/account")}>
                  <Settings size={16} /> Account & security
                </a>
                <button onClick={logout}>
                  <LogOut size={16} /> Sign out
                </button>
              </div>
            </details>
          </div>
        </header>
        <main id="main" className="workspace-main" tabIndex={-1}>
          {error && (
            <p className="a-alert error" role="alert">
              {error}
            </p>
          )}
          {children}
        </main>
        <footer className="workspace-footer">
          <span>
            {name} <span aria-hidden="true">/</span> Editorial studio
          </span>
          <a href={path("/account")}>
            Your account <ArrowUpRight size={13} />
          </a>
        </footer>
      </div>
    </div>
  );
}
