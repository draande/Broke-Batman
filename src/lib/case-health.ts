export type HealthInput = {
  statusId: string;
  dateApplied: Date | string | null;
  archivedAt?: Date | string | null;
  interviews: { startsAt: Date | string; outcome: string }[];
  followUps?: { dueAt: Date | string; completedAt: Date | string | null }[];
  history: { toStatus: string; createdAt?: Date | string }[];
};

const CLOSED_STATUSES = ["rejected", "withdrawn", "ghosted", "accepted"];
const NON_RESPONSE_STATUSES = [
  "saved",
  "preparing",
  "applied",
  "withdrawn",
  "ghosted",
];

/**
 * Returns the timestamp of the most recent continuous entry into "applied".
 * Used for the 14-day Applied reminder rule so re-entering Applied resets the clock.
 */
export function appliedStageEnteredAt(app: HealthInput): Date | null {
  if (app.statusId !== "applied" || app.archivedAt) return null;
  const sorted = [...app.history]
    .filter((h) => h.createdAt)
    .sort(
      (a, b) =>
        new Date(b.createdAt!).getTime() - new Date(a.createdAt!).getTime(),
    );
  const latestApplied = sorted.find((h) => h.toStatus === "applied");
  if (latestApplied?.createdAt) return new Date(latestApplied.createdAt);
  return app.dateApplied ? new Date(app.dateApplied) : null;
}

/**
 * True when an active (non-archived) application has been continuously in
 * "applied" for >= 14 full days with no response and no pending scheduled follow-up.
 */
export function needsFourteenDayFollowUp(
  app: HealthInput,
  now = Date.now(),
): { eligible: boolean; daysInApplied: number } {
  if (app.archivedAt || app.statusId !== "applied") {
    return { eligible: false, daysInApplied: 0 };
  }
  const entered = appliedStageEnteredAt(app);
  if (!entered || isNaN(entered.getTime())) {
    return { eligible: false, daysInApplied: 0 };
  }
  const hasScheduledFollowUp = (app.followUps || []).some(
    (f) => !f.completedAt && new Date(f.dueAt).getTime() >= now - 86400000,
  );
  if (hasScheduledFollowUp) {
    return { eligible: false, daysInApplied: 0 };
  }
  const daysInApplied = Math.floor((now - entered.getTime()) / 86400000);
  return { eligible: daysInApplied >= 14, daysInApplied };
}

export function caseHealth(
  app: HealthInput,
  staleDays = 21,
  pending = false,
  now = Date.now(),
) {
  if (CLOSED_STATUSES.includes(app.statusId)) return "CLOSED";
  if (pending) return "ACTION REQUIRED";
  if (
    app.interviews.some(
      (i) => i.outcome === "Scheduled" && +new Date(i.startsAt) > now,
    )
  )
    return "INTERVIEWING";
  const age = app.dateApplied
    ? (now - +new Date(app.dateApplied)) / 86400000
    : 0;
  const response = app.history.some(
    (h) => !NON_RESPONSE_STATUSES.includes(h.toStatus),
  );
  if (!response && age >= staleDays) return "STALE";
  if (needsFourteenDayFollowUp(app, now).eligible) return "FOLLOW-UP DUE";
  return !response && age >= 8 ? "WAITING" : "ACTIVE";
}
