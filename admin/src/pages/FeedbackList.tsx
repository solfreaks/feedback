import { useState, useEffect, useRef } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import api from "../api";
import Avatar from "../components/Avatar";
import { PageHeader, SummaryStrip, StatusMark, Stars } from "../components/ui";
import type { App } from "../types";
import { timeAgo, fullDate } from "../utils/time";
import { FilterBar, FilterPill, FilterGroup, SearchInput } from "../components/filters/FilterBar";

interface FeedbackItem {
  id: string;
  rating: number;
  category: string;
  status: string;
  comment?: string;
  createdAt: string;
  user: { id: string; name: string; email: string; avatarUrl?: string };
  app: { id: string; name: string };
  _count: { replies: number };
  isUnread?: boolean;
}

interface FeedbackStats {
  totalFeedbacks: number;
  averageRating: number;
  byCategory: { category: string; count: number; avgRating: number }[];
  byRating: { rating: number; count: number }[];
}

const categoryLabels: Record<string, string> = {
  bug_report: "Bug Report",
  feature_request: "Feature Request",
  suggestion: "Suggestion",
  complaint: "Complaint",
  general: "General",
};
const categoryDot: Record<string, string> = {
  bug_report: "bg-brick-500",
  feature_request: "bg-gray-500",
  suggestion: "bg-gray-500",
  complaint: "bg-ochre-500",
  general: "bg-gray-300",
};

const statusLabels: Record<string, string> = {
  new: "New",
  acknowledged: "Acknowledged",
  in_progress: "In Progress",
  resolved: "Resolved",
};
const statusDot: Record<string, string> = {
  new: "bg-ochre-500",
  acknowledged: "bg-gray-400",
  in_progress: "bg-dusk-500",
  resolved: "bg-pine-600",
};


export default function FeedbackList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [apps, setApps] = useState<App[]>([]);
  const [stats, setStats] = useState<FeedbackStats | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [focusedIdx, setFocusedIdx] = useState<number>(-1);
  const focusedIdxRef = useRef(focusedIdx);
  focusedIdxRef.current = focusedIdx;
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const page = parseInt(searchParams.get("page") || "1");
  const appId = searchParams.get("appId") || "";
  const category = searchParams.get("category") || "";
  const status = searchParams.get("status") || "";
  const rating = searchParams.get("rating") || "";
  const unread = searchParams.get("unread") === "true";
  const search = searchParams.get("search") || "";

  // Local input mirror so typing stays snappy; we commit to URL on Enter.
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => { setSearchInput(search); }, [search]);
  const commitSearch = () => {
    const p = new URLSearchParams(searchParams);
    const v = searchInput.trim();
    if (v) p.set("search", v); else p.delete("search");
    p.delete("page");
    setSearchParams(p);
  };

  useEffect(() => {
    Promise.all([
      api.get("/admin/apps"),
      api.get("/admin/feedback-stats"),
    ]).then(([appsRes, statsRes]) => {
      setApps(appsRes.data);
      setStats(statsRes.data);
    });
  }, []);

  useEffect(() => {
    setLoading(true);
    const params: any = { page, limit: 20 };
    if (appId) params.appId = appId;
    if (category) params.category = category;
    if (status) params.status = status;
    if (rating) params.rating = rating;
    if (search) params.search = search;
    if (unread) params.unread = "true";
    api.get("/admin/feedbacks", { params }).then((r) => {
      setFeedbacks(r.data.feedbacks);
      setTotal(r.data.total);
      setLoading(false);
    });
  }, [page, appId, category, status, rating, search, unread]);

  // Keyboard shortcuts mirror TicketList: J/K to move, Enter to open.
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "j" || e.key === "ArrowDown") {
        e.preventDefault();
        setFocusedIdx((i) => Math.min(i + 1, feedbacks.length - 1));
      } else if (e.key === "k" || e.key === "ArrowUp") {
        e.preventDefault();
        setFocusedIdx((i) => Math.max(i - 1, 0));
      } else if (e.key === "Enter" && focusedIdxRef.current >= 0) {
        const f = feedbacks[focusedIdxRef.current];
        if (f) navigate(`/feedbacks/${f.id}`);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [feedbacks, navigate]);

  useEffect(() => { setFocusedIdx(-1); }, [feedbacks]);

  const toggleFilter = (key: string, value: string) => {
    const p = new URLSearchParams(searchParams);
    if (p.get(key) === value) p.delete(key); else p.set(key, value);
    p.set("page", "1");
    setSearchParams(p);
  };

  const toggleBoolFilter = (key: string) => {
    const p = new URLSearchParams(searchParams);
    if (p.get(key) === "true") p.delete(key); else p.set(key, "true");
    p.set("page", "1");
    setSearchParams(p);
  };

  const toggleSelect = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAllOnPage = () => {
    const pageIds = feedbacks.map((f) => f.id);
    const allOnPageSelected = pageIds.every((id) => selected.has(id));
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const clearSelection = () => setSelected(new Set());

  const refetch = async () => {
    const params: any = { page, limit: 20 };
    if (appId) params.appId = appId;
    if (category) params.category = category;
    if (status) params.status = status;
    if (rating) params.rating = rating;
    if (search) params.search = search;
    if (unread) params.unread = "true";
    const r = await api.get("/admin/feedbacks", { params });
    setFeedbacks(r.data.feedbacks);
    setTotal(r.data.total);
  };

  const bulkStatus = async (newStatus: string) => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    try {
      await api.patch("/admin/feedbacks/bulk", { ids, status: newStatus });
      clearSelection();
      await refetch();
    } catch (err) {
      console.error("Bulk update failed:", err);
    }
  };

  const bulkDelete = async () => {
    const ids = Array.from(selected);
    if (ids.length === 0) return;
    if (!window.confirm(`Delete ${ids.length} feedback${ids.length === 1 ? "" : "s"}? This cannot be undone.`)) return;
    try {
      await api.delete("/admin/feedbacks/bulk", { data: { ids } });
      clearSelection();
      await refetch();
    } catch (err) {
      console.error("Bulk delete failed:", err);
    }
  };

  const exportCsv = async () => {
    const params: any = {};
    if (appId) params.appId = appId;
    if (category) params.category = category;
    if (status) params.status = status;
    if (rating) params.rating = rating;
    if (search) params.search = search;
    try {
      const res = await api.get("/admin/feedbacks/export.csv", { params, responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `feedbacks-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("CSV export failed:", err);
    }
  };

  const totalPages = Math.ceil(total / 20);
  const activeFilters = [appId, category, status, rating, search].filter(Boolean).length
    + (unread ? 1 : 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Feedback"
        description={`${total} responses from users across all apps`}
        actions={
          <button onClick={exportCsv} title="Export current results as CSV"
            className="inline-flex items-center gap-2 h-8 px-3 rounded-lg border border-gray-200 bg-white text-[13px] font-medium text-gray-700 hover:bg-gray-50">
            <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export CSV
          </button>
        }
      />

      {stats && (() => {
        const low = stats.byRating.filter((r) => r.rating <= 2).reduce((n, r) => n + r.count, 0);
        const top = [...stats.byCategory].sort((a, b) => b.count - a.count)[0];
        return (
          <SummaryStrip items={[
            { label: "Responses", value: stats.totalFeedbacks },
            { label: "Average rating", value: Number(stats.averageRating).toFixed(1), hint: <Stars rating={Math.round(stats.averageRating)} /> },
            { label: "Rated 1–2 stars", value: low, tone: low > 0 ? "alert" : "muted", hint: "Worth a reply" },
            { label: "Most common", value: top ? top.count : 0, hint: top ? categoryLabels[top.category] ?? top.category : "No data",
              to: top ? `/feedbacks?category=${top.category}` : undefined },
          ]} />
        );
      })()}

      {/* Filter bar. Primary axis is status; category/rating/app live behind
          the "More filters" popover so the bar stays one row at normal widths. */}
      <FilterBar
        primary={
          <>
            {Object.entries(statusLabels).map(([k, v]) => (
              <FilterPill
                key={k}
                label={v}
                active={status === k}
                onClick={() => toggleFilter("status", k)}
                dot={statusDot[k]}
              />
            ))}
            <span className="w-px h-5 bg-gray-200 mx-1" />
            <FilterPill
              label="Unread"
              active={unread}
              onClick={() => toggleBoolFilter("unread")}
              dot="bg-pine-500"
            />
          </>
        }
        search={
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            onEnter={commitSearch}
            placeholder="Search feedback…"
          />
        }
        more={
          <>
            <FilterGroup label="Category">
              {Object.entries(categoryLabels).map(([k, v]) => (
                <FilterPill
                  key={k}
                  label={v}
                  active={category === k}
                  onClick={() => toggleFilter("category", k)}
                  dot={categoryDot[k]}
                />
              ))}
            </FilterGroup>
            <FilterGroup label="Rating">
              {[5, 4, 3, 2, 1].map((r) => (
                <FilterPill
                  key={r}
                  label={`${"★".repeat(r)} ${r}`}
                  active={rating === String(r)}
                  onClick={() => toggleFilter("rating", String(r))}
                  dot={r >= 4 ? "bg-pine-500" : r === 3 ? "bg-ochre-500" : "bg-brick-500"}
                />
              ))}
            </FilterGroup>
            {apps.length > 0 && (
              <FilterGroup label="App">
                {apps.map((a) => (
                  <FilterPill
                    key={a.id}
                    label={a.name}
                    active={appId === a.id}
                    onClick={() => toggleFilter("appId", a.id)}
                  />
                ))}
              </FilterGroup>
            )}
          </>
        }
        activeCount={activeFilters}
        onClear={() => setSearchParams({})}
      />

      {loading ? (
        <div className="flex items-center justify-center h-40">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-pine-600" />
        </div>
      ) : (
        <>
          {feedbacks.length > 0 && (
            <div className="mb-2 flex items-center gap-2 px-1">
              <input
                type="checkbox"
                aria-label="Select all on page"
                checked={feedbacks.every((f) => selected.has(f.id))}
                onChange={toggleSelectAllOnPage}
                className="rounded cursor-pointer"
              />
              <span className="text-xs text-gray-500">Select all on this page</span>
            </div>
          )}
          {/* Feedback inbox — compact rows; the comment itself is the headline */}
          <div className="space-y-3">
            {feedbacks.length > 0 && (
            <ul className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100 overflow-hidden">
            {feedbacks.map((fb, idx) => {
              const lowRating = fb.rating > 0 && fb.rating <= 2;
              return (
              <li
                key={fb.id}
                className={`relative flex items-start gap-3 pl-4 transition-colors hover:bg-gray-50 ${
                  selected.has(fb.id) ? "bg-pine-50" : ""
                } ${idx === focusedIdx ? "outline outline-2 -outline-offset-2 outline-pine-400" : ""} ${
                  lowRating ? "shadow-[inset_3px_0_0_0_var(--color-brick-400)]" : ""
                }`}
              >
              <input
                type="checkbox"
                aria-label={`Select feedback from ${fb.user.name}`}
                checked={selected.has(fb.id)}
                onChange={() => toggleSelect(fb.id)}
                className="rounded cursor-pointer mt-4"
              />
              <Link to={`/feedbacks/${fb.id}`} className="flex-1 min-w-0 flex items-start gap-3 py-3 pr-5">
                <span
                  className={`w-2 h-2 mt-3 rounded-full flex-shrink-0 ${fb.isUnread ? "bg-pine-500" : ""}`}
                  title={fb.isUnread ? "Unread — user has activity you haven't seen" : undefined}
                />
                <Avatar name={fb.user.name} avatarUrl={fb.user.avatarUrl} size={28} />
                <div className="flex-1 min-w-0">
                  <p className={`text-sm text-gray-900 line-clamp-2 ${fb.isUnread ? "font-semibold" : "font-medium"}`}>
                    {fb.comment || <span className="italic font-normal text-gray-400">Rating only — no comment</span>}
                  </p>
                  <div className="flex items-center gap-2 mt-1 text-xs text-gray-500 min-w-0">
                    <span className="truncate max-w-[180px]" title={fb.user.email}>{fb.user.name}</span>
                    <span className="text-gray-300">·</span>
                    <span className="truncate max-w-[140px]">{fb.app.name}</span>
                    {fb._count.replies > 0 && (
                      <span className="flex items-center gap-1 text-gray-400 flex-shrink-0" title={`${fb._count.replies} replies`}>
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                        </svg>
                        {fb._count.replies}
                      </span>
                    )}
                  </div>
                  {/* Small screens: status, rating and age move under the text */}
                  <div className="flex sm:hidden items-center gap-2 mt-1.5">
                    <StatusMark status={fb.status} kind="feedback" />
                    <Stars rating={fb.rating} />
                    <span className="ml-auto text-xs text-gray-400 whitespace-nowrap">{timeAgo(fb.createdAt)}</span>
                  </div>
                </div>
                <div className="hidden sm:flex items-center gap-3 flex-shrink-0 [&>*:nth-child(2)]:w-28">
                  <span className="hidden md:inline w-28 truncate text-[12.5px] text-gray-500">
                    {categoryLabels[fb.category] || fb.category}
                  </span>
                  <StatusMark status={fb.status} kind="feedback" />
                  <Stars rating={fb.rating} className="ml-1" />
                  <span className="w-16 text-right text-xs text-gray-400 whitespace-nowrap" title={fullDate(fb.createdAt)}>
                    {timeAgo(fb.createdAt)}
                  </span>
                </div>
              </Link>
              </li>
              );
            })}
            </ul>
            )}

            {feedbacks.length === 0 && (
              <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
                <svg className="w-8 h-8 text-gray-300 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <p className="text-gray-400">No feedbacks found</p>
                {activeFilters > 0 && <p className="text-xs text-gray-400 mt-1">Try adjusting your filters</p>}
              </div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <p className="text-sm text-gray-500">
                Showing {(page - 1) * 20 + 1}-{Math.min(page * 20, total)} of {total}
              </p>
              <div className="flex items-center gap-1">
                <button onClick={() => toggleFilter("page", String(page - 1))} disabled={page <= 1}
                  className="p-2 border border-gray-300 rounded-lg text-sm bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let p: number;
                  if (totalPages <= 5) p = i + 1;
                  else if (page <= 3) p = i + 1;
                  else if (page >= totalPages - 2) p = totalPages - 4 + i;
                  else p = page - 2 + i;
                  return (
                    <button key={p} onClick={() => { const sp = new URLSearchParams(searchParams); sp.set("page", String(p)); setSearchParams(sp); }}
                      className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                        p === page ? "bg-pine-600 text-white" : "bg-white text-gray-600 border border-gray-300 hover:bg-gray-50"
                      }`}>
                      {p}
                    </button>
                  );
                })}
                <button onClick={() => { const sp = new URLSearchParams(searchParams); sp.set("page", String(page + 1)); setSearchParams(sp); }}
                  disabled={page >= totalPages}
                  className="p-2 border border-gray-300 rounded-lg text-sm bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {selected.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-30 bg-gray-900 text-white rounded-xl shadow-2xl px-4 py-3 flex items-center gap-3">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <div className="w-px h-6 bg-white/20" />
          <div className="relative group">
            <button className="px-3 py-1.5 rounded-md bg-white/10 hover:bg-white/20 text-xs font-medium">
              Status ▾
            </button>
            <div className="absolute bottom-full left-0 mb-1 bg-white text-gray-800 rounded-lg shadow-lg hidden group-hover:block min-w-[140px]">
              {(["new", "acknowledged", "in_progress", "resolved"] as const).map((s) => (
                <button key={s} onClick={() => bulkStatus(s)}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-gray-50 capitalize">
                  {s.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
          <div className="w-px h-6 bg-white/20" />
          <button onClick={bulkDelete}
            className="px-3 py-1.5 rounded-md text-xs font-medium text-brick-200 hover:bg-brick-500/20">
            Delete
          </button>
          <button onClick={clearSelection}
            className="px-3 py-1.5 rounded-md text-xs font-medium text-gray-300 hover:bg-white/10">
            Cancel
          </button>
        </div>
      )}
    </div>
  );
}
