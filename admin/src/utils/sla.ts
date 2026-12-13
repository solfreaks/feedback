import type { Ticket } from "../types";
import { formatDuration } from "./time";

export type SlaState =
  | { kind: "none" } // no deadline set
  | { kind: "met" } // resolved on or before the deadline
  | { kind: "missed"; by: string } // resolved after the deadline
  | { kind: "done" } // resolved, but resolution time unknown (legacy data)
  | { kind: "overdue"; by: string } // still active, past the deadline
  | { kind: "due"; left: string; urgent: boolean }; // still active, before the deadline

const SLA_URGENT_MS = 4 * 3600000; // highlight when under 4h remain

export function ticketSla(t: Pick<Ticket, "status" | "slaDeadline" | "resolvedAt">): SlaState {
  const isDone = t.status === "resolved" || t.status === "closed";
  if (!t.slaDeadline) return isDone ? { kind: "done" } : { kind: "none" };
  const deadline = new Date(t.slaDeadline).getTime();

  if (isDone) {
    if (!t.resolvedAt) return { kind: "done" };
    const late = new Date(t.resolvedAt).getTime() - deadline;
    return late > 0 ? { kind: "missed", by: formatDuration(late) } : { kind: "met" };
  }

  const diff = deadline - Date.now();
  if (diff <= 0) return { kind: "overdue", by: formatDuration(-diff) };
  return { kind: "due", left: formatDuration(diff), urgent: diff < SLA_URGENT_MS };
}
