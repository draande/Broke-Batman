import { describe, it, expect } from "vitest";
import { brand, THEMES, alfredCopy } from "@/lib/brand";
import {
  maskCompany,
  maskPosition,
  maskPerson,
  maskEmail,
  maskSalary,
  maskText,
  maskURL,
  maskInitials,
} from "@/lib/stealth";
import {
  needsFourteenDayFollowUp,
  caseHealth,
  appliedStageEnteredAt,
} from "@/lib/case-health";
import { parseText } from "@/server/integrations/job-postings";
import { preferenceSchema } from "@/schemas/forms";

describe("brand identity and themes", () => {
  it("exposes all four Gotham themes including legacy dark/light IDs", () => {
    expect(THEMES.map((t) => t.id)).toEqual([
      "dark",
      "light",
      "noir",
      "beyond",
    ]);
    expect(brand.markPath).toContain("M2 9");
    expect(brand.tiePath).toContain("M30.4");
    expect(brand.markSimplePath.length).toBeGreaterThan(20);
  });

  it("toggles Alfred's Commentary cleanly between dry humor and professional copy", () => {
    expect(alfredCopy.emptyInbox(true)).toContain("sir");
    expect(alfredCopy.emptyInbox(false)).not.toContain("sir");
    expect(alfredCopy.offerBanner(true)).toContain("Wayne Manor");
    expect(alfredCopy.offerBanner(false)).toBe("Offer stage reached.");
  });

  it("accepts all four themes and optional Utility Belt mode flags in preferenceSchema", () => {
    for (const theme of ["dark", "light", "noir", "beyond"] as const) {
      const parsed = preferenceSchema.safeParse({
        weeklyTarget: 10,
        streakEnabled: true,
        theme,
        timezone: "America/Los_Angeles",
        detectiveVision: true,
        stealthMode: false,
        alfredCommentary: true,
        cinematicEffects: false,
      });
      expect(parsed.success).toBe(true);
    }
  });
});

describe("Stealth Mode display masking", () => {
  it("masks identifying values deterministically when enabled and passes through when disabled", () => {
    expect(maskCompany("Wayne Enterprises", false)).toBe("Wayne Enterprises");
    const masked = maskCompany("Wayne Enterprises", true);
    expect(masked).not.toContain("Wayne");
    expect(masked).toBe(maskCompany("Wayne Enterprises", true));
    expect(maskPosition("Staff Engineer", true)).toBe("Protected Role");
    expect(maskPerson("Lucius Fox", true)).not.toContain("Lucius");
    expect(maskEmail("lucius@wayne.example", true)).toContain("masked.invalid");
    expect(maskSalary("$180K – $220K", true)).toBe("••••••");
    expect(maskSalary("—", true)).toBe("—");
    expect(maskText("Private note secret", true)).not.toContain("secret");
    expect(maskURL("https://wayne.example/job/99", true)).toContain(
      "redacted.invalid",
    );
    expect(maskInitials("Wayne Enterprises", true)).toBe("••");
  });
});

describe("14-day Applied reminder rule", () => {
  const now = new Date("2026-12-23T12:00:00Z").getTime();
  const daysAgo = (d: number) => new Date(now - d * 86400000);

  it("triggers strictly at >= 14 continuous days in Applied", () => {
    const base = {
      statusId: "applied",
      dateApplied: daysAgo(13),
      archivedAt: null,
      interviews: [],
      followUps: [],
      history: [{ toStatus: "applied", createdAt: daysAgo(13) }],
    };
    expect(needsFourteenDayFollowUp(base, now).eligible).toBe(false);
    expect(
      needsFourteenDayFollowUp(
        {
          ...base,
          dateApplied: daysAgo(14),
          history: [{ toStatus: "applied", createdAt: daysAgo(14) }],
        },
        now,
      ),
    ).toEqual({ eligible: true, daysInApplied: 14 });
    expect(
      caseHealth(
        {
          ...base,
          dateApplied: daysAgo(14),
          history: [{ toStatus: "applied", createdAt: daysAgo(14) }],
        },
        21,
        false,
        now,
      ),
    ).toBe("FOLLOW-UP DUE");
  });

  it("resets clock on re-entry into Applied and suppresses for archived or scheduled follow-up", () => {
    const reentry = {
      statusId: "applied",
      dateApplied: daysAgo(30),
      archivedAt: null,
      interviews: [],
      followUps: [],
      history: [
        { toStatus: "applied", createdAt: daysAgo(30) },
        { toStatus: "saved", createdAt: daysAgo(5) },
        { toStatus: "applied", createdAt: daysAgo(3) },
      ],
    };
    expect(appliedStageEnteredAt(reentry)?.toISOString()).toBe(
      daysAgo(3).toISOString(),
    );
    expect(needsFourteenDayFollowUp(reentry, now).eligible).toBe(false);

    const archived = {
      ...reentry,
      archivedAt: daysAgo(1),
      history: [{ toStatus: "applied", createdAt: daysAgo(20) }],
    };
    expect(needsFourteenDayFollowUp(archived, now).eligible).toBe(false);

    const withFollowUp = {
      ...reentry,
      history: [{ toStatus: "applied", createdAt: daysAgo(20) }],
      followUps: [{ dueAt: daysAgo(-2), completedAt: null }],
    };
    expect(needsFourteenDayFollowUp(withFollowUp, now).eligible).toBe(false);
  });
});

describe("posting parser upgrades", () => {
  it("extracts requisition ID, currency, period, and flags broad regions", () => {
    const parsed = parseText(
      "Company: Wayne Tech\nTitle: Senior Engineer\nReq ID: REQ-48219\nLocation: United States\nCompensation: €85 - €110 per hour\nRequired: TypeScript, PostgreSQL",
    );
    expect(parsed.requisitionId).toBe("REQ-48219");
    expect(parsed.salaryCurrency).toBe("EUR");
    expect(parsed.salaryPeriod).toBe("hourly");
    expect(parsed.locationIsBroadRegion).toBe(true);
    expect(parsed.location).toBe("United States");
  });
});
