export type AppNavItem = {
  to: string;
  label: string;
  end?: boolean;
  group?: "create" | "promote" | "account";
};

export const APP_NAV: AppNavItem[] = [
  { to: "/app", label: "Dashboard", end: true, group: "create" },
  { to: "/app/pages", label: "Pages", group: "create" },
  { to: "/app/voice", label: "Voice Training", group: "create" },
  { to: "/app/videos", label: "Videos", group: "create" },
  { to: "/app/bonuses", label: "Bonuses", group: "create" },
  { to: "/app/thumbnails", label: "Thumbnails", group: "create" },
  { to: "/app/email", label: "Email", group: "promote" },
  { to: "/app/write", label: "Write", group: "promote" },
  { to: "/app/knowledge", label: "Knowledge", group: "promote" },
  { to: "/app/agency", label: "Agency", group: "account" },
  { to: "/app/credits", label: "Credits", group: "account" },
  { to: "/app/credits/buy", label: "Buy credits", group: "account" },
  { to: "/app/account", label: "Account", group: "account" },
];

const TITLE_MAP: Array<{ match: RegExp; title: string }> = [
  { match: /^\/app\/?$/, title: "Dashboard" },
  { match: /^\/app\/pages\/[^/]+/, title: "Page Builder" },
  { match: /^\/app\/pages/, title: "Pages" },
  { match: /^\/app\/voice/, title: "Voice Training" },
  { match: /^\/app\/videos\/new/, title: "New Video" },
  { match: /^\/app\/videos\/[^/]+/, title: "Video Editor" },
  { match: /^\/app\/videos/, title: "Videos" },
  { match: /^\/app\/bonuses\/bundles/, title: "Bonus Bundle" },
  { match: /^\/app\/bonuses\/[^/]+/, title: "Bonus Editor" },
  { match: /^\/app\/bonuses/, title: "Bonuses" },
  { match: /^\/app\/thumbnails\/[^/]+/, title: "Thumbnail Editor" },
  { match: /^\/app\/thumbnails/, title: "Thumbnails" },
  { match: /^\/app\/email/, title: "Email" },
  { match: /^\/app\/write/, title: "Write" },
  { match: /^\/app\/knowledge/, title: "Knowledge" },
  { match: /^\/app\/agency/, title: "Agency" },
  { match: /^\/app\/credits\/buy/, title: "Buy credits" },
  { match: /^\/app\/credits/, title: "Credits" },
  { match: /^\/app\/account/, title: "Account" },
];

export function titleForPath(pathname: string): string {
  for (const entry of TITLE_MAP) {
    if (entry.match.test(pathname)) return entry.title;
  }
  return "Workspace";
}
