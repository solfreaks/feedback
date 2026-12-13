import { useState, useEffect, useCallback, useRef, lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import Login from "./pages/Login";

// Pages are code-split: each one downloads the first time it's opened, so the
// login screen and first page load fast (Recharts only ships with the Dashboard).
const pageLoaders = {
  dashboard: () => import("./pages/Dashboard"),
  tickets: () => import("./pages/TicketList"),
  ticketDetail: () => import("./pages/TicketDetail"),
  feedbacks: () => import("./pages/FeedbackList"),
  feedbackDetail: () => import("./pages/FeedbackDetail"),
  apps: () => import("./pages/Apps"),
  appDetail: () => import("./pages/AppDetail"),
  announcements: () => import("./pages/Announcements"),
  users: () => import("./pages/Users"),
  settings: () => import("./pages/Settings"),
};
const Dashboard = lazy(pageLoaders.dashboard);
const TicketList = lazy(pageLoaders.tickets);
const TicketDetail = lazy(pageLoaders.ticketDetail);
const FeedbackList = lazy(pageLoaders.feedbacks);
const FeedbackDetail = lazy(pageLoaders.feedbackDetail);
const Apps = lazy(pageLoaders.apps);
const AppDetail = lazy(pageLoaders.appDetail);
const Announcements = lazy(pageLoaders.announcements);
const Users = lazy(pageLoaders.users);
const Settings = lazy(pageLoaders.settings);

// Start downloading a page's code on hover/focus of its nav link.
const prefetchByPath: Record<string, () => Promise<unknown>> = {
  "/": pageLoaders.dashboard,
  "/tickets": () => Promise.all([pageLoaders.tickets(), pageLoaders.ticketDetail()]),
  "/feedbacks": () => Promise.all([pageLoaders.feedbacks(), pageLoaders.feedbackDetail()]),
  "/users": pageLoaders.users,
  "/apps": () => Promise.all([pageLoaders.apps(), pageLoaders.appDetail()]),
  "/announcements": pageLoaders.announcements,
  "/settings": pageLoaders.settings,
};
function prefetchPage(path: string) {
  prefetchByPath[path]?.().catch(() => {});
}

function PageFallback() {
  return (
    <div className="flex items-center justify-center py-24" role="status" aria-label="Loading">
      <div className="w-8 h-8 border-2 border-gray-200 border-t-pine-500 rounded-full animate-spin" />
    </div>
  );
}
import NotificationDropdown from "./components/NotificationDropdown";
import Avatar from "./components/Avatar";
import api from "./api";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

interface NavCounts {
  openTickets: number;
  newFeedbacks: number;
  totalUsers: number;
  totalApps: number;
}

const mainNav = [
  { to: "/", label: "Dashboard", section: "main", icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
    </svg>
  )},
];

const supportNav = [
  { to: "/tickets", label: "Tickets", section: "support", badgeKey: "openTickets" as const, badgeColor: "bg-pine-500", icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 6v.75m0 3v.75m0 3v.75m0 3V18m-9-5.25h5.25M7.5 15h3M3.375 5.25c-.621 0-1.125.504-1.125 1.125v3.026a2.999 2.999 0 010 5.198v3.026c0 .621.504 1.125 1.125 1.125h17.25c.621 0 1.125-.504 1.125-1.125v-3.026a2.999 2.999 0 010-5.198V6.375c0-.621-.504-1.125-1.125-1.125H3.375z" />
    </svg>
  )},
  { to: "/feedbacks", label: "Feedback", section: "support", badgeKey: "newFeedbacks" as const, badgeColor: "bg-ochre-500", icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 8.25h9m-9 3H12m-9.75 1.51c0 1.6 1.123 2.994 2.707 3.227 1.129.166 2.27.293 3.423.379.35.026.67.21.865.501L12 21l2.755-4.133a1.14 1.14 0 01.865-.501 48.172 48.172 0 003.423-.379c1.584-.233 2.707-1.626 2.707-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z" />
    </svg>
  )},
];

const manageNav = [
  { to: "/users", label: "Users", section: "manage", icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  )},
  { to: "/apps", label: "Apps", section: "manage", icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L12 12.75l-5.571-3m11.142 0l4.179 2.25L12 17.25l-9.75-5.25 4.179-2.25m11.142 0l4.179 2.25L12 21.75l-9.75-5.25 4.179-2.25" />
    </svg>
  )},
  { to: "/announcements", label: "Announcements", section: "manage", icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.34 15.84c-.688-.06-1.386-.09-2.09-.09H7.5a4.5 4.5 0 110-9h.75c.704 0 1.402-.03 2.09-.09m0 9.18c.253.962.584 1.892.985 2.783.247.55.06 1.21-.463 1.511l-.657.38c-.551.318-1.26.117-1.527-.461a20.845 20.845 0 01-1.44-4.282m3.102.069a18.03 18.03 0 01-.59-4.59c0-1.586.205-3.124.59-4.59m0 9.18a23.848 23.848 0 018.835 2.535M10.34 6.66a23.847 23.847 0 008.835-2.535" />
    </svg>
  )},
  { to: "/settings", label: "Settings", section: "manage", icon: (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.5} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.594 3.94c.09-.542.56-.94 1.11-.94h2.593c.55 0 1.02.398 1.11.94l.213 1.281c.063.374.313.686.645.87.074.04.147.083.22.127.324.196.72.257 1.075.124l1.217-.456a1.125 1.125 0 011.37.49l1.296 2.247a1.125 1.125 0 01-.26 1.431l-1.003.827c-.293.24-.438.613-.431.992a6.759 6.759 0 010 .255c-.007.378.138.75.43.99l1.005.828c.424.35.534.954.26 1.43l-1.298 2.247a1.125 1.125 0 01-1.369.491l-1.217-.456c-.355-.133-.75-.072-1.076.124a6.57 6.57 0 01-.22.128c-.331.183-.581.495-.644.869l-.213 1.28c-.09.543-.56.941-1.11.941h-2.594c-.55 0-1.02-.398-1.11-.94l-.213-1.281c-.062-.374-.312-.686-.644-.87a6.52 6.52 0 01-.22-.127c-.325-.196-.72-.257-1.076-.124l-1.217.456a1.125 1.125 0 01-1.369-.49l-1.297-2.247a1.125 1.125 0 01.26-1.431l1.004-.827c.292-.24.437-.613.43-.992a6.932 6.932 0 010-.255c.007-.378-.138-.75-.43-.99l-1.004-.828a1.125 1.125 0 01-.26-1.43l1.297-2.247a1.125 1.125 0 011.37-.491l1.216.456c.356.133.751.072 1.076-.124.072-.044.146-.087.22-.128.332-.183.582-.495.644-.869l.214-1.281z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  )},
];

const pageTitles: Record<string, string> = {
  "/": "Dashboard",
  "/tickets": "Tickets",
  "/feedbacks": "Feedback",
  "/users": "Users",
  "/apps": "Applications",
  "/announcements": "Announcements",
  "/settings": "Settings",
};

// Minimum time between sidebar badge refreshes triggered by navigation.
const NAV_COUNTS_MIN_INTERVAL = 30_000;

function Layout() {
  const location = useLocation();
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem("user") || "{}");
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem("sidebar-collapsed") === "true";
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [counts, setCounts] = useState<NavCounts>({ openTickets: 0, newFeedbacks: 0, totalUsers: 0, totalApps: 0 });
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);

  // Fetch nav counts — the layout now stays mounted across pages, so refresh on
  // navigation/focus at most every 30s instead of 3 API calls per click.
  const lastCountsFetch = useRef(0);
  const fetchCounts = useCallback(() => {
    if (Date.now() - lastCountsFetch.current < NAV_COUNTS_MIN_INTERVAL) return;
    lastCountsFetch.current = Date.now();
    Promise.all([
      api.get("/admin/analytics").catch(() => ({ data: { overview: { openTickets: 0 } } })),
      api.get("/admin/feedback-stats").catch(() => ({ data: { totalFeedbacks: 0 } })),
      api.get("/admin/apps").catch(() => ({ data: [] })),
    ]).then(([analyticsRes, feedbackRes, appsRes]) => {
      setCounts({
        openTickets: analyticsRes.data.overview?.openTickets || 0,
        newFeedbacks: feedbackRes.data.totalFeedbacks || 0,
        totalUsers: 0,
        totalApps: Array.isArray(appsRes.data) ? appsRes.data.length : 0,
      });
    });
  }, []);

  useEffect(() => { fetchCounts(); }, [location.pathname, fetchCounts]);

  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") fetchCounts(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [fetchCounts]);

  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || t.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const toggleCollapsed = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sidebar-collapsed", String(next));
      return next;
    });
  }, []);

  const isActive = (path: string) => {
    if (path === "/") return location.pathname === "/";
    return location.pathname.startsWith(path);
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    window.location.href = "/login";
  };

  // Search handler
  const handleSearch = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      // Simple search routing
      if (q.includes("ticket")) navigate("/tickets");
      else if (q.includes("feedback")) navigate("/feedbacks");
      else if (q.includes("user")) navigate("/users");
      else if (q.includes("app")) navigate("/apps");
      else if (q.includes("setting")) navigate("/settings");
      else navigate(`/tickets?search=${encodeURIComponent(q)}`);
      setSearchQuery("");
    }
  };

  // Get breadcrumb
  const getBreadcrumb = () => {
    const parts = location.pathname.split("/").filter(Boolean);
    if (parts.length === 0) return null;
    const crumbs: { label: string; to?: string }[] = [];
    if (parts[0] === "tickets") {
      crumbs.push({ label: "Tickets", to: "/tickets" });
      if (parts[1]) crumbs.push({ label: "Details" });
    } else if (parts[0] === "feedbacks") {
      crumbs.push({ label: "Feedback", to: "/feedbacks" });
      if (parts[1]) crumbs.push({ label: "Details" });
    } else {
      const title = pageTitles[`/${parts[0]}`] || parts[0];
      crumbs.push({ label: title });
    }
    return crumbs;
  };

  const breadcrumbs = getBreadcrumb();

  const sidebarW = collapsed ? "w-[64px]" : "w-[232px]";

  const renderNavItem = (item: typeof mainNav[0] & { badgeKey?: keyof NavCounts; badgeColor?: string }) => {
    const active = isActive(item.to);
    const count = item.badgeKey ? counts[item.badgeKey] : 0;
    return (
      <Link key={item.to} to={item.to} title={collapsed ? item.label : undefined}
        aria-current={active ? "page" : undefined}
        onClick={() => setMobileOpen(false)}
        onMouseEnter={() => prefetchPage(item.to)}
        onFocus={() => prefetchPage(item.to)}
        className={`relative flex items-center gap-2.5 rounded-lg border transition-colors ${
          collapsed ? "justify-center w-10 h-10 mx-auto" : "px-2.5 h-9"
        } ${
          active
            ? "bg-white border-gray-200 text-gray-900"
            : "border-transparent text-gray-600 hover:text-gray-900 hover:bg-gray-100"
        }`}>
        <span className={`flex-shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px] ${active ? "text-pine-600" : "text-gray-400"}`}>{item.icon}</span>
        {!collapsed && (
          <>
            <span className={`text-[13.5px] flex-1 ${active ? "font-semibold" : "font-medium"}`}>{item.label}</span>
            {count > 0 && (
              <span className="text-[12px] tabular-nums text-gray-500">{count > 999 ? "999+" : count}</span>
            )}
          </>
        )}
        {collapsed && count > 0 && (
          <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-pine-500" />
        )}
      </Link>
    );
  };

  const sectionLabel = (label: string) =>
    collapsed
      ? <div className="my-3 mx-3 border-t border-gray-200" />
      : <p className="mt-6 mb-1.5 px-2.5 text-[12px] font-medium text-gray-400">{label}</p>;

  const sidebarContent = (
    <>
      {/* Wordmark */}
      <div className={`h-14 flex items-center flex-shrink-0 ${collapsed ? "justify-center" : "px-4"}`}>
        <Link to="/" className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded-lg bg-pine-700 flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M5 13v-1a7 7 0 0114 0v1" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <rect x="3" y="13" width="4" height="6" rx="1.5" fill="currentColor" />
              <rect x="17" y="13" width="4" height="6" rx="1.5" fill="currentColor" />
            </svg>
          </span>
          {!collapsed && <span className="text-[15px] font-semibold tracking-[-0.01em] text-gray-900">SupportDesk</span>}
        </Link>
        {!collapsed && (
          <button onClick={toggleCollapsed} title="Collapse sidebar" aria-label="Collapse sidebar"
            className="hidden lg:flex ml-auto w-7 h-7 items-center justify-center rounded-md text-gray-400 hover:bg-gray-200/60 hover:text-gray-700">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M9.5 4.5v15" /></svg>
          </button>
        )}
      </div>

      {/* Navigation */}
      <nav className={`flex-1 pt-2 pb-4 ${collapsed ? "px-2" : "px-3"} overflow-y-auto`} aria-label="Main">
        <div className="space-y-0.5">{mainNav.map(renderNavItem)}</div>
        {sectionLabel("Support")}
        <div className="space-y-0.5">{supportNav.map(renderNavItem)}</div>
        {sectionLabel("Manage")}
        <div className="space-y-0.5">{manageNav.map(renderNavItem)}</div>
      </nav>

      {/* Account */}
      <div className={`flex-shrink-0 ${collapsed ? "p-2 flex flex-col items-center gap-1" : "p-3"}`}>
        {collapsed ? (
          <>
            <Link to="/settings" title={user.name}><Avatar name={user.name || "Admin"} avatarUrl={user.avatarUrl} size={30} /></Link>
            <button onClick={toggleCollapsed} title="Expand sidebar" aria-label="Expand sidebar"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700">
              <svg className="w-4 h-4 rotate-180" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" /></svg>
            </button>
          </>
        ) : (
          <div className="flex items-center gap-2.5 px-1.5 py-1.5">
            <Link to="/settings" className="flex items-center gap-2.5 flex-1 min-w-0 rounded-lg">
              <Avatar name={user.name || "Admin"} avatarUrl={user.avatarUrl} size={30} />
              <span className="min-w-0">
                <span className="block text-[13px] font-medium text-gray-900 truncate">{user.name || "Admin"}</span>
                <span className="block text-[12px] text-gray-500 truncate">{user.role === "super_admin" ? "Super admin" : "Admin"}</span>
              </span>
            </Link>
            <button onClick={logout} title="Sign out" aria-label="Sign out"
              className="w-8 h-8 flex items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={1.75} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" /></svg>
            </button>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-gray-100">
      {mobileOpen && (
        <div className="fixed inset-0 bg-gray-950/30 z-40 lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      {/* Sidebar sits on the desk; the page is a sheet laid on top of it. */}
      <aside className={`${sidebarW} hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 transition-[width] duration-200`}>
        {sidebarContent}
      </aside>
      <aside className={`w-[248px] bg-gray-100 flex flex-col fixed inset-y-0 left-0 z-50 transition-transform duration-200 lg:hidden ${
        mobileOpen ? "translate-x-0 shadow-xl" : "-translate-x-full"
      }`}>
        {sidebarContent}
      </aside>

      <div className={`min-h-screen lg:py-2 lg:pr-2 transition-[padding] duration-200 ${collapsed ? "lg:pl-[64px]" : "lg:pl-[232px]"}`}>
        <div className="min-h-screen lg:min-h-[calc(100vh-16px)] bg-white lg:border lg:border-gray-200 lg:rounded-2xl flex flex-col">
          <header className="sticky top-0 lg:top-2 z-20 h-14 flex items-center gap-3 px-4 sm:px-6 border-b border-gray-200 bg-white/90 backdrop-blur lg:rounded-t-2xl">
            <button onClick={() => setMobileOpen(true)} aria-label="Open menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-gray-500 hover:bg-gray-100">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" /></svg>
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[13.5px] min-w-0 flex-1">
              {breadcrumbs ? breadcrumbs.map((crumb, i) => (
                <span key={i} className="flex items-center gap-1.5 min-w-0">
                  {i > 0 && <span className="text-gray-300">/</span>}
                  {crumb.to ? (
                    <Link to={crumb.to} className="text-gray-500 hover:text-gray-900 truncate">{crumb.label}</Link>
                  ) : (
                    <span className="text-gray-900 font-medium truncate">{crumb.label}</span>
                  )}
                </span>
              )) : <span className="text-gray-900 font-medium">Dashboard</span>}
            </nav>

            <div className="hidden md:block relative w-72">
              <svg className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24" aria-hidden>
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
              </svg>
              <input ref={searchRef} type="search" placeholder="Search tickets" aria-label="Search tickets"
                value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)} onBlur={() => setSearchFocused(false)}
                onKeyDown={handleSearch}
                className="w-full h-8 rounded-lg border border-gray-200 bg-gray-50 pl-9 pr-8 text-[13px] text-gray-900 placeholder-gray-400 focus:outline-none focus:bg-white focus:border-pine-400" />
              {!searchFocused && !searchQuery && (
                <kbd className="absolute right-2 top-1/2 -translate-y-1/2 hidden lg:inline-flex px-1.5 rounded border border-gray-200 text-[11px] text-gray-400">/</kbd>
              )}
            </div>

            <NotificationDropdown />
          </header>

          <main className="flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
            <Suspense fallback={<PageFallback />}>
              <Outlet />
            </Suspense>
          </main>
        </div>
      </div>
    </div>
  );
}

export { Avatar };

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/tickets" element={<TicketList />} />
          <Route path="/tickets/:id" element={<TicketDetail />} />
          <Route path="/feedbacks" element={<FeedbackList />} />
          <Route path="/feedbacks/:id" element={<FeedbackDetail />} />
          <Route path="/apps" element={<Apps />} />
          <Route path="/apps/:id" element={<AppDetail />} />
          <Route path="/announcements" element={<Announcements />} />
          <Route path="/users" element={<Users />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
