import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/*
 * Shared building blocks for the admin panel. Status is shown with a small
 * glyph that fills as work progresses (empty ring → half → full), so state
 * reads the same way on every page without relying on colour alone.
 */

const TICKET_STATUS: Record<string, { label: string; fill: "empty" | "half" | "done" | "closed" }> = {
  open: { label: "Open", fill: "empty" },
  in_progress: { label: "In progress", fill: "half" },
  resolved: { label: "Resolved", fill: "done" },
  closed: { label: "Closed", fill: "closed" },
};

const FEEDBACK_STATUS: Record<string, { label: string; fill: "new" | "empty" | "half" | "done" }> = {
  new: { label: "New", fill: "new" },
  acknowledged: { label: "Acknowledged", fill: "empty" },
  in_progress: { label: "In progress", fill: "half" },
  resolved: { label: "Resolved", fill: "done" },
};

function StatusGlyph({ fill }: { fill: "new" | "empty" | "half" | "done" | "closed" }) {
  const common = { width: 14, height: 14, viewBox: "0 0 14 14", "aria-hidden": true } as const;
  switch (fill) {
    case "new":
      return <svg {...common}><circle cx="7" cy="7" r="4" className="fill-ochre-500" /></svg>;
    case "empty":
      return <svg {...common}><circle cx="7" cy="7" r="5.25" fill="none" strokeWidth="1.5" className="stroke-gray-400" /></svg>;
    case "half":
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="5.25" fill="none" strokeWidth="1.5" className="stroke-dusk-500" />
          <path d="M7 3.5a3.5 3.5 0 010 7z" className="fill-dusk-500" />
        </svg>
      );
    case "done":
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="6" className="fill-pine-600" />
          <path d="M4.5 7.2l1.7 1.7 3.3-3.6" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case "closed":
      return (
        <svg {...common}>
          <circle cx="7" cy="7" r="6" className="fill-gray-400" />
          <path d="M4.5 7.2l1.7 1.7 3.3-3.6" fill="none" stroke="white" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function StatusMark({ status, kind = "ticket", className = "" }: { status: string; kind?: "ticket" | "feedback"; className?: string }) {
  const meta = (kind === "ticket" ? TICKET_STATUS : FEEDBACK_STATUS)[status] ?? { label: status.replace(/_/g, " "), fill: "empty" as const };
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] text-gray-700 ${className}`}>
      <StatusGlyph fill={meta.fill} />
      {meta.label}
    </span>
  );
}

const PRIORITY_LEVEL: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 };

/** Signal-strength bars; critical swaps to a filled brick marker. */
export function PriorityMark({ priority, showLabel = true }: { priority: string; showLabel?: boolean }) {
  const level = PRIORITY_LEVEL[priority] ?? 0;
  const label = priority.charAt(0).toUpperCase() + priority.slice(1);
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] ${level === 4 ? "text-brick-700 font-medium" : "text-gray-700"}`} title={`${label} priority`}>
      {level === 4 ? (
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          <rect x="1" y="1" width="12" height="12" rx="3" className="fill-brick-500" />
          <path d="M7 4v3.5M7 9.8v.2" stroke="white" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden>
          {[0, 1, 2].map((i) => (
            <rect key={i} x={1.5 + i * 4} y={9 - i * 3} width="3" height={4 + i * 3} rx="0.75"
              className={i < level ? "fill-gray-700" : "fill-gray-300"} />
          ))}
        </svg>
      )}
      {showLabel && label}
    </span>
  );
}

export function Stars({ rating, className = "" }: { rating: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-px ${className}`} role="img" aria-label={`${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <svg key={s} width="13" height="13" viewBox="0 0 20 20" aria-hidden className={s <= rating ? "fill-ochre-400" : "fill-gray-200"}>
          <path d="M9.05 2.93c.3-.92 1.6-.92 1.9 0l1.07 3.29a1 1 0 00.95.69h3.46c.97 0 1.37 1.24.59 1.81l-2.8 2.03a1 1 0 00-.36 1.12l1.07 3.29c.3.92-.76 1.69-1.54 1.12l-2.8-2.03a1 1 0 00-1.18 0l-2.8 2.03c-.78.57-1.84-.2-1.54-1.12l1.07-3.29a1 1 0 00-.36-1.12L2.98 8.72c-.78-.57-.38-1.81.59-1.81h3.46a1 1 0 00.95-.69l1.07-3.29z" />
        </svg>
      ))}
    </span>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-[22px] font-semibold tracking-[-0.015em] text-gray-900">{title}</h1>
        {description && <p className="mt-0.5 text-[13.5px] text-gray-500">{description}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}

export interface SummaryItem {
  label: string;
  value: ReactNode;
  to?: string;
  /** "alert" turns the figure brick when it needs attention. */
  tone?: "default" | "alert" | "muted";
  hint?: ReactNode;
}

/** One row of key figures sharing a single frame, divided by hairlines. */
export function SummaryStrip({ items }: { items: SummaryItem[] }) {
  return (
    <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-flow-col lg:auto-cols-fr rounded-xl border border-gray-200 bg-white overflow-hidden divide-gray-200 [&>*]:border-gray-200 [&>*]:border-b sm:[&>*]:border-r lg:[&>*]:border-b-0 lg:[&>*:last-child]:border-r-0">
      {items.map((it) => {
        const inner = (
          <>
            <dt className="text-[12.5px] text-gray-500">{it.label}</dt>
            <dd className={`mt-1 text-[26px] leading-none font-semibold tracking-[-0.02em] tabular-nums ${
              it.tone === "alert" ? "text-brick-600" : it.tone === "muted" ? "text-gray-400" : "text-gray-900"
            }`}>{it.value}</dd>
            {it.hint && <dd className="mt-1.5 text-[12px] text-gray-500">{it.hint}</dd>}
          </>
        );
        return it.to ? (
          <Link key={it.label} to={it.to} className="block px-5 py-4 hover:bg-gray-50 focus-visible:bg-gray-50">{inner}</Link>
        ) : (
          <div key={it.label} className="px-5 py-4">{inner}</div>
        );
      })}
    </dl>
  );
}

export function Panel({ title, description, action, children, className = "", bodyClassName = "" }: {
  title?: ReactNode; description?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; bodyClassName?: string;
}) {
  return (
    <section className={`rounded-xl border border-gray-200 bg-white ${className}`}>
      {(title || action) && (
        <header className="flex items-center justify-between gap-4 px-5 pt-4 pb-3">
          <div className="min-w-0">
            {title && <h2 className="text-[14.5px] font-semibold text-gray-900">{title}</h2>}
            {description && <p className="text-[12.5px] text-gray-500">{description}</p>}
          </div>
          {action}
        </header>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="px-5 py-10 text-center text-[13px] text-gray-500">{children}</p>;
}
