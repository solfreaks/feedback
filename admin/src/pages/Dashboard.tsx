import { useState, useEffect, useCallback, useRef } from "react";
import { Link } from "react-router-dom";
import api from "../api";
import type { Analytics, Ticket } from "../types";
import { PageHeader, SummaryStrip, Panel, StatusMark, PriorityMark, Stars, EmptyState } from "../components/ui";
import { ticketSla } from "../utils/sla";
import { timeAgo } from "../utils/time";

interface FeedbackStats {
  totalFeedbacks: number;
  averageRating: number;
  byCategory: { category: string; count: number; avgRating: number }[];
  byRating: { rating: number; count: number }[];
  byApp: { appName: string; count: number; avgRating: number }[];
}

interface MyDashboard {
  role: string;
  assignedAppIds: string[] | null;
  myTickets: Ticket[];
  myOpenCount: number;
  myTotalAssigned: number;
  myResolvedCount: number;
  mySlaBreached: number;
  trends: {
    ticketsCurrent: number;
    ticketsPrev: number;
    ticketsChange: number;
    feedbacksCurrent: number;
    feedbacksPrev: number;
    feedbacksChange: number;
  };
  unassignedCount: number;
  slaCompliance: {
    total: number;
    met: number;
    breached: number;
    rate: number;
  };
  workload: { adminId: string; name: string; count: number }[];
  activity: {
    id: string;
    field: string;
    oldValue: string | null;
    newValue: string | null;
    createdAt: string;
    user: { id: string; name: string; avatarUrl?: string };
    ticket: { id: string; title: string; app: { name: string } };
  }[];
}

const categoryLabels: Record<string, string> = {
  bug_report: "Bug reports", feature_request: "Feature requests",
  suggestion: "Suggestions", complaint: "Complaints", general: "General",
};

function trendText(change: number) {
  if (!change) return "Same as previous period";
  return `${change > 0 ? "Up" : "Down"} ${Math.abs(change)}% on previous period`;
}

function activityDescription(field: string, oldValue: string | null, newValue: string | null, names: Record<string, string> = {}) {
  const nice = (v: string | null) => (v ? v.replace(/_/g, " ") : "none");
  switch (field) {
    case "status": return `moved from ${nice(oldValue)} to ${nice(newValue)}`;
    case "priority": return `set priority to ${nice(newValue)}`;
    case "assignedTo": return newValue ? (names[newValue] ? `assigned it to ${names[newValue]}` : "reassigned it") : "unassigned it";
    default: return `updated ${field}`;
  }
}

function SlaText({ t }: { t: Ticket }) {
  const s = ticketSla(t);
  switch (s.kind) {
    case "overdue": return <span className="text-brick-600 font-medium">Overdue {s.by}</span>;
    case "due": return <span className={s.urgent ? "text-ochre-700 font-medium" : "text-gray-500"}>{s.left} left</span>;
    case "met": return <span className="text-gray-500">Met</span>;
    case "missed": return <span className="text-brick-600">Missed by {s.by}</span>;
    default: return <span className="text-gray-400">—</span>;
  }
}

/** Horizontal stacked bar with a legend underneath. */
function Breakdown({ parts }: { parts: { label: string; value: number; className: string; to?: string }[] }) {
  const total = parts.reduce((n, p) => n + p.value, 0);
  return (
    <div>
      <div className="flex h-2 rounded-full overflow-hidden bg-gray-100" role="img"
        aria-label={parts.map((p) => `${p.label} ${p.value}`).join(", ")}>
        {total > 0 && parts.filter((p) => p.value > 0).map((p) => (
          <div key={p.label} className={p.className} style={{ width: `${(p.value / total) * 100}%` }} />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5">
        {parts.map((p) => {
          const body = (
            <>
              <span className={`w-2 h-2 rounded-sm ${p.className}`} />
              <span className="flex-1 text-gray-600">{p.label}</span>
              <span className="tabular-nums font-medium text-gray-900">{p.value}</span>
            </>
          );
          return (
            <li key={p.label} className="text-[13px]">
              {p.to
                ? <Link to={p.to} className="flex items-center gap-2 rounded hover:text-gray-900">{body}</Link>
                : <span className="flex items-center gap-2">{body}</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

interface RecentFeedback {
  id: string;
  rating: number;
  category: string;
  comment?: string;
  createdAt: string;
  user: { id: string; name: string; email: string; avatarUrl?: string };
  app: { id: string; name: string };
  _count: { replies: number };
}

const DATE_RANGE_OPTIONS = [
  { label: "7 days", value: 7 },
  { label: "30 days", value: 30 },
  { label: "90 days", value: 90 },
];

export default function Dashboard() {
  const [stats, setStats] = useState<Analytics | null>(null);
  const [fbStats, setFbStats] = useState<FeedbackStats | null>(null);
  const [recentFeedbacks, setRecentFeedbacks] = useState<RecentFeedback[]>([]);
  const [myDash, setMyDash] = useState<MyDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState(7);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const timerRef = useRef<ReturnType<typeof setInterval>>(undefined);

  const user = JSON.parse(localStorage.getItem("user") || "{}");

  const fetchData = useCallback((days: number) => {
    api.get("/admin/my-dashboard", { params: { days } }).then((myRes) => {
      const my: MyDashboard = myRes.data;
      setMyDash(my);

      const scopeParams: Record<string, string> = {};
      if (my.assignedAppIds && my.assignedAppIds.length > 0) {
        scopeParams.appIds = my.assignedAppIds.join(",");
      }

      return Promise.all([
        api.get("/admin/analytics", { params: scopeParams }),
        api.get("/admin/feedback-stats", { params: scopeParams }),
        api.get("/admin/feedbacks", { params: { limit: 5, ...scopeParams } }),
      ]);
    }).then(([ticketRes, fbRes, recentFbRes]) => {
      setStats(ticketRes.data);
      setFbStats(fbRes.data);
      setRecentFeedbacks(recentFbRes.data.feedbacks ?? []);
      setLastRefresh(new Date());
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchData(dateRange);
    // Auto-refresh every 30s — but only while the tab is visible. Refresh
    // immediately when the admin comes back to the tab.
    timerRef.current = setInterval(() => {
      if (document.visibilityState === "visible") fetchData(dateRange);
    }, 30000);
    const onVisible = () => {
      if (document.visibilityState === "visible") fetchData(dateRange);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [dateRange, fetchData]);

  // Derived values (safe to compute even while loading, using nullish defaults)
  const overview = stats?.overview;
  const totalTickets = overview?.totalTickets ?? 0;
  const resolvedClosed = (overview?.resolvedTickets ?? 0) + (overview?.closedTickets ?? 0);
  const resolutionRate = totalTickets > 0 ? Math.round((resolvedClosed / totalTickets) * 100) : 0;
  const sla = myDash?.slaCompliance;
  const slaRate = sla?.rate ?? 100;

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true">
        <div className="sdk-skeleton h-8 w-72" />
        <div className="sdk-skeleton h-24 w-full" />
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="sdk-skeleton h-72 lg:col-span-2" />
          <div className="sdk-skeleton h-72" />
        </div>
      </div>
    );
  }

  const isSuperAdmin = myDash?.role === "super_admin";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const firstName = (user.name || "there").split(" ")[0];
  const unassigned = myDash?.unassignedCount ?? 0;
  const critical = overview?.criticalOpen ?? 0;
  const breached = overview?.slaBreached ?? 0;
  const ratingCounts = Object.fromEntries((fbStats?.byRating ?? []).map((r) => [r.rating, r.count]));
  const ratingMax = Math.max(1, ...Object.values(ratingCounts));
  const workload = myDash?.workload ?? [];
  const adminNames = Object.fromEntries(workload.map((w) => [w.adminId, w.name]));
  const workloadMax = Math.max(1, ...workload.map((w) => w.count));
  const priorities = ["critical", "high", "medium", "low"];
  const byPriority = Object.fromEntries((stats?.byPriority ?? []).map((p) => [p.priority, p.count]));
  const categories = [...(fbStats?.byCategory ?? [])].sort((x, y) => y.count - x.count);

  return (
    <div className="space-y-6 max-w-[1280px]">
      <PageHeader
        title={`${greeting}, ${firstName}`}
        description={
          <>
            {isSuperAdmin
              ? "All apps"
              : `Your ${myDash?.assignedAppIds?.length ?? 0} assigned app${(myDash?.assignedAppIds?.length ?? 0) !== 1 ? "s" : ""}`}
            , updated {lastRefresh.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
          </>
        }
        actions={
          <div role="group" aria-label="Date range" className="inline-flex rounded-lg border border-gray-200 p-0.5 bg-gray-50">
            {DATE_RANGE_OPTIONS.map((opt) => (
              <button key={opt.value} onClick={() => setDateRange(opt.value)} aria-pressed={dateRange === opt.value}
                className={`px-3 h-7 rounded-md text-[12.5px] font-medium ${
                  dateRange === opt.value ? "bg-white text-gray-900 border border-gray-200" : "text-gray-500 hover:text-gray-900"
                }`}>
                {opt.label}
              </button>
            ))}
          </div>
        }
      />

      <SummaryStrip items={[
        { label: "Open tickets", value: overview?.openTickets ?? 0, to: "/tickets?status=open",
          hint: myDash?.trends ? trendText(myDash.trends.ticketsChange) : undefined },
        { label: "Unassigned", value: unassigned, to: "/tickets?assignedTo=unassigned", tone: unassigned > 0 ? "alert" : "muted", hint: unassigned > 0 ? "Needs an owner" : "All owned" },
        { label: "Critical", value: critical, to: "/tickets?priority=critical", tone: critical > 0 ? "alert" : "muted", hint: "Open or in progress" },
        { label: "SLA met", value: `${slaRate}%`, tone: slaRate < 70 ? "alert" : "default",
          hint: breached > 0 ? `${breached} breached` : "No breaches" },
        { label: "Resolved", value: `${resolutionRate}%`, hint: `${resolvedClosed} of ${totalTickets} tickets` },
        { label: "Avg rating", value: (fbStats?.averageRating ?? 0).toFixed(1), to: "/feedbacks",
          hint: myDash?.trends ? `${myDash.trends.feedbacksCurrent} new feedback` : undefined },
      ]} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title="Assigned to you"
          description={`${myDash?.myOpenCount ?? 0} active, ${myDash?.myResolvedCount ?? 0} resolved`}
          action={<Link to={`/tickets?assignedTo=${user.id ?? ""}`} className="text-[13px] font-medium text-pine-700 hover:text-pine-800">View all</Link>}>
          {myDash && myDash.myTickets.length > 0 ? (
            <ul className="border-t border-gray-100 divide-y divide-gray-100">
              {myDash.myTickets.map((t) => (
                <li key={t.id}>
                  <Link to={`/tickets/${t.id}`} className="grid grid-cols-[1fr_auto] sm:grid-cols-[minmax(0,1fr)_110px_110px_120px] items-center gap-x-4 gap-y-1 px-5 py-3 hover:bg-gray-50">
                    <span className="min-w-0">
                      <span className="block truncate text-[13.5px] font-medium text-gray-900">{t.title}</span>
                      <span className="block truncate text-[12.5px] text-gray-500">{t.app?.name} · {t.user?.name}</span>
                    </span>
                    <span className="hidden sm:block"><StatusMark status={t.status} /></span>
                    <span className="hidden sm:block"><PriorityMark priority={t.priority} /></span>
                    <span className="text-[13px] text-right"><SlaText t={t} /></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState>Nothing assigned to you right now.</EmptyState>
          )}
        </Panel>

        <Panel title="Recent activity">
          {(myDash?.activity ?? []).length > 0 ? (
            <ol className="px-5 pb-4 space-y-3.5 max-h-[340px] overflow-y-auto">
              {myDash!.activity.map((a) => (
                <li key={a.id} className="text-[13px] leading-snug">
                  <p className="text-gray-700">
                    <span className="font-medium text-gray-900">{a.user.name}</span>{" "}
                    {activityDescription(a.field, a.oldValue, a.newValue, adminNames)}
                  </p>
                  <p className="mt-0.5 flex gap-2 text-[12.5px]">
                    <Link to={`/tickets/${a.ticket.id}`} className="truncate text-gray-500 hover:text-gray-900 underline decoration-gray-300 underline-offset-2">{a.ticket.title}</Link>
                    <span className="flex-shrink-0 text-gray-400">{timeAgo(a.createdAt)}</span>
                  </p>
                </li>
              ))}
            </ol>
          ) : (
            <EmptyState>No ticket changes yet.</EmptyState>
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Panel title="Tickets by status" bodyClassName="px-5 pb-5">
          <Breakdown parts={[
            { label: "Open", value: overview?.openTickets ?? 0, className: "bg-gray-400", to: "/tickets?status=open" },
            { label: "In progress", value: overview?.inProgressTickets ?? 0, className: "bg-dusk-500", to: "/tickets?status=in_progress" },
            { label: "Resolved", value: overview?.resolvedTickets ?? 0, className: "bg-pine-600", to: "/tickets?status=resolved" },
            { label: "Closed", value: overview?.closedTickets ?? 0, className: "bg-gray-300", to: "/tickets?status=closed" },
          ]} />
          <h3 className="mt-6 mb-2 text-[13px] font-medium text-gray-900">By priority</h3>
          <ul className="space-y-1.5">
            {priorities.map((p) => (
              <li key={p}>
                <Link to={`/tickets?priority=${p}`} className="flex items-center justify-between text-[13px] hover:text-gray-900">
                  <PriorityMark priority={p} />
                  <span className="tabular-nums font-medium text-gray-900">{byPriority[p] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title="Feedback" description={`${fbStats?.totalFeedbacks ?? 0} responses`} bodyClassName="px-5 pb-5">
          <ul className="space-y-1.5">
            {[5, 4, 3, 2, 1].map((r) => (
              <li key={r} className="grid grid-cols-[auto_1fr_2.5rem] items-center gap-3 text-[13px]">
                <Stars rating={r} />
                <span className="h-1.5 rounded-full bg-gray-100 overflow-hidden">
                  <span className={`block h-full rounded-full ${r <= 2 ? "bg-brick-400" : "bg-ochre-400"}`}
                    style={{ width: `${((ratingCounts[r] ?? 0) / ratingMax) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums text-gray-700">{ratingCounts[r] ?? 0}</span>
              </li>
            ))}
          </ul>
          {categories.length > 0 && (
            <>
              <h3 className="mt-6 mb-2 text-[13px] font-medium text-gray-900">By category</h3>
              <ul className="space-y-1.5">
                {categories.map((c) => (
                  <li key={c.category}>
                    <Link to={`/feedbacks?category=${c.category}`} className="flex items-center justify-between text-[13px] text-gray-600 hover:text-gray-900">
                      <span>{categoryLabels[c.category] ?? c.category}</span>
                      <span className="flex items-center gap-3">
                        <span className="text-gray-400 tabular-nums">{c.avgRating.toFixed(1)} avg</span>
                        <span className="w-6 text-right tabular-nums font-medium text-gray-900">{c.count}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Panel>

        <Panel title={isSuperAdmin ? "Team workload" : "Recent feedback"} description={isSuperAdmin ? "Active tickets per admin" : undefined}
          bodyClassName={isSuperAdmin ? "px-5 pb-5" : ""}>
          {isSuperAdmin ? (
            workload.length > 0 ? (
              <ul className="space-y-2.5">
                {workload.map((w) => (
                  <li key={w.adminId} className="text-[13px]">
                    <div className="flex justify-between">
                      <span className="text-gray-700 truncate">{w.name}</span>
                      <span className="tabular-nums font-medium text-gray-900">{w.count}</span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-gray-100 overflow-hidden">
                      <div className="h-full rounded-full bg-pine-600" style={{ width: `${(w.count / workloadMax) * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-[13px] text-gray-500">No active tickets are assigned.</p>
          ) : (
            <FeedbackRows items={recentFeedbacks} />
          )}
        </Panel>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Latest tickets" action={<Link to="/tickets" className="text-[13px] font-medium text-pine-700 hover:text-pine-800">All tickets</Link>}>
          {(stats?.recentTickets ?? []).length > 0 ? (
            <ul className="border-t border-gray-100 divide-y divide-gray-100">
              {stats!.recentTickets.map((t) => (
                <li key={t.id}>
                  <Link to={`/tickets/${t.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-gray-50">
                    <StatusMark status={t.status} className="[&>svg]:flex-shrink-0 w-[14px] overflow-hidden" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-gray-900">{t.title}</span>
                      <span className="block truncate text-[12.5px] text-gray-500">{t.app?.name} · {t.user?.name}</span>
                    </span>
                    <PriorityMark priority={t.priority} showLabel={false} />
                    <span className="w-16 text-right text-[12.5px] text-gray-400">{timeAgo(t.createdAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : <EmptyState>No tickets yet.</EmptyState>}
        </Panel>

        {isSuperAdmin && (
          <Panel title="Latest feedback" action={<Link to="/feedbacks" className="text-[13px] font-medium text-pine-700 hover:text-pine-800">All feedback</Link>}>
            <FeedbackRows items={recentFeedbacks} />
          </Panel>
        )}
      </div>
    </div>
  );
}

function FeedbackRows({ items }: { items: RecentFeedback[] }) {
  if (items.length === 0) return <EmptyState>No feedback yet.</EmptyState>;
  return (
    <ul className="border-t border-gray-100 divide-y divide-gray-100">
      {items.map((f) => (
        <li key={f.id}>
          <Link to={`/feedbacks/${f.id}`} className="block px-5 py-3 hover:bg-gray-50">
            <span className="flex items-center justify-between gap-3">
              <Stars rating={f.rating} />
              <span className="text-[12.5px] text-gray-400">{timeAgo(f.createdAt)}</span>
            </span>
            <span className="mt-1 block truncate text-[13.5px] text-gray-900">{f.comment || <span className="text-gray-400">No comment</span>}</span>
            <span className="block truncate text-[12.5px] text-gray-500">{f.user?.name} · {f.app?.name}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
