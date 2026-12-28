import type { Permission } from "@/server/identity/permissions";

export const navigation = [
  {
    label: "Workspace",
    items: [
      {
        label: "Overview",
        path: "/",
        icon: "overview",
        permission: "studio.access",
      },
      {
        label: "Editorial Calendar",
        path: "/calendar",
        icon: "calendar",
        permission: "calendar.read",
      },
      {
        label: "My Tasks",
        path: "/tasks",
        icon: "tasks",
        permission: "studio.access",
      },
      {
        label: "Review Queue",
        path: "/review",
        icon: "review",
        permission: "articles.review",
      },
      {
        label: "Publishing Jobs",
        path: "/publishing-jobs",
        icon: "jobs",
        permission: "jobs.manage",
      },
    ],
  },
  {
    label: "Content",
    items: [
      {
        label: "Articles",
        path: "/articles",
        icon: "articles",
        permission: "articles.create",
        anyPermissions: ["articles.edit-own", "articles.read-any"],
      },
      {
        label: "Categories",
        path: "/categories",
        icon: "categories",
        permission: "categories.manage",
      },
      { label: "Tags", path: "/tags", icon: "tags", permission: "tags.manage" },
      {
        label: "Article Series",
        path: "/series",
        icon: "series",
        permission: "series.manage",
      },
      {
        label: "Knowledge Topics",
        path: "/topics",
        icon: "topics",
        permission: "topics.manage",
      },
      {
        label: "Authors",
        path: "/authors",
        icon: "authors",
        permission: "authors.manage",
      },
      {
        label: "Media Library",
        path: "/media",
        icon: "media",
        permission: "media.upload",
        anyPermissions: ["media.read-any", "media.manage"],
      },
    ],
  },
  {
    label: "Football Data",
    items: [
      {
        label: "Competitions",
        path: "/competitions",
        icon: "competitions",
        permission: "football.view",
      },
      {
        label: "Teams",
        path: "/teams",
        icon: "teams",
        permission: "football.view",
      },
      {
        label: "Seasons",
        path: "/seasons",
        icon: "seasons",
        permission: "football.view",
      },
      {
        label: "Fixtures",
        path: "/fixtures",
        icon: "fixtures",
        permission: "football.view",
      },
    ],
  },
  {
    label: "Website",
    items: ["Homepage", "Navigation", "Pages", "Footer", "Brand Settings"].map(
      (label) => ({ label }),
    ),
  },
  {
    label: "Audience & Growth",
    items: ["Analytics", "Newsletter", "SEO", "Redirects", "Monetization"].map(
      (label) => ({ label }),
    ),
  },
  {
    label: "Administration",
    items: [
      {
        label: "Staff",
        path: "/staff",
        icon: "staff",
        permission: "staff.roles",
      },
      {
        label: "Invitations",
        path: "/invitations",
        icon: "invitations",
        permission: "staff.invite",
      },
      {
        label: "Roles & Permissions",
        path: "/roles",
        icon: "roles",
        permission: "roles.manage",
      },
      {
        label: "Audit Logs",
        path: "/audit",
        icon: "audit",
        permission: "audit.read",
      },
      { label: "Integrations" },
      { label: "Publication settings", path: "/site", icon: "account", permission: "owners.manage" },
    ],
  },
  {
    label: "Personal",
    items: [
      {
        label: "Account & Security",
        path: "/account",
        icon: "account",
        permission: "studio.access",
      },
    ],
  },
] as const;
export type NavigationItem = {
  label: string;
  path?: string;
  icon?: string;
  permission?: string;
  anyPermissions?: readonly string[];
};
export function visibleNavigation(grants: readonly string[]) {
  return navigation
    .map((group) => ({
      label: group.label,
      items: (group.items as readonly NavigationItem[]).filter(
        (item) =>
          item.path &&
          ((item.permission && grants.includes(item.permission)) ||
            item.anyPermissions?.some((p) => grants.includes(p))),
      ),
    }))
    .filter((group) => group.items.length);
}
export const workspacePermissions: Record<string, Permission> = {
  home: "studio.access",
  staff: "staff.roles",
  invitations: "staff.invite",
  roles: "roles.manage",
  audit: "audit.read",
  account: "studio.access",
};
export function workspacePath(prefix: string, path = "/") {
  if (!path.startsWith("/") || path.startsWith("//") || /[\\\r\n]/.test(path))
    throw new Error("Invalid workspace path");
  return prefix + path;
}
