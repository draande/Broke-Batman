import { describe, it, expect } from "vitest";
import { computeAnalytics } from "@/lib/analytics";
import {
  zonedDateTimeToISO,
  isoToZonedInputValue,
  isValidTimezone,
} from "@/lib/timezone";
import {
  classifyEmail,
  matchEmail,
  emailActions,
} from "@/lib/email-intelligence";
import {
  canonicalSkill,
  skillCategory,
  EXTRACTION_SKILL_TERMS,
} from "@/lib/skills-intelligence";
import { buildICS } from "@/lib/ics";
import {
  draftFollowUpEmail,
  draftThankYouEmail,
  formatSalaryRange,
} from "@/lib/email-templates";
import { extractPlainText } from "@/server/jobs/gmail-sync";

describe("timezone helpers", () => {
  it("converts wall-clock times accurately across timezones and DST", () => {
    expect(isValidTimezone("America/Los_Angeles")).toBe(true);
    expect(isValidTimezone("Not/Real")).toBe(false);
    // PDT in October is UTC-7
    expect(zonedDateTimeToISO("2026-10-15T14:00", "America/Los_Angeles")).toBe(
      "2026-10-15T21:00:00.000Z",
    );
    // PST in December is UTC-8
    expect(zonedDateTimeToISO("2026-12-15T14:00", "America/Los_Angeles")).toBe(
      "2026-12-15T22:00:00.000Z",
    );
    // Round-trip
    expect(
      isoToZonedInputValue("2026-10-15T21:00:00.000Z", "America/Los_Angeles"),
    ).toBe("2026-10-15T14:00");
  });
});

describe("analytics funnel consistency and median/positive metrics", () => {
  it("excludes unapplied drafts from final-round funnel count and computes median + positive rate", () => {
    const now = new Date("2026-10-20T12:00:00Z");
    const apps = [
      {
        company: "A",
        source: "Direct",
        workMode: "Remote",
        createdAt: now,
        dateApplied: new Date("2026-10-01T12:00:00Z"),
        status: { id: "rejected", label: "Rejected", category: "closed" },
        history: [
          { createdAt: new Date("2026-10-03T12:00:00Z"), toStatus: "rejected" },
        ],
      },
      {
        company: "B",
        source: "Direct",
        workMode: "Remote",
        createdAt: now,
        dateApplied: new Date("2026-10-01T12:00:00Z"),
        status: { id: "offer", label: "Offer", category: "offer" },
        history: [
          {
            createdAt: new Date("2026-10-05T12:00:00Z"),
            toStatus: "technical-interview",
          },
          { createdAt: new Date("2026-10-15T12:00:00Z"), toStatus: "offer" },
        ],
      },
      {
        // No dateApplied — must NOT inflate finals count
        company: "Draft",
        source: "Direct",
        workMode: "Remote",
        createdAt: now,
        dateApplied: null,
        status: { id: "final-round", label: "Final Round", category: "final" },
        history: [{ createdAt: now, toStatus: "final-round" }],
      },
    ];
    const result = computeAnalytics(apps, now);
    expect(result.applied).toBe(2);
    expect(result.responseRate).toBe(100);
    expect(result.positiveResponseRate).toBe(50);
    expect(result.averageResponseDays).toBe(3);
    expect(result.medianResponseDays).toBe(3);
    expect(result.funnel.find((f) => f.name === "Final rounds")?.value).toBe(0);
  });
});

describe("upgraded email intelligence", () => {
  it("does not match empty company names or short substrings inside unrelated words", () => {
    const apps = [
      { id: "empty", company: "", position: "Engineer", contacts: [] },
      { id: "go", company: "Go", position: "Backend", contacts: [] },
    ];
    const res = matchEmail(
      {
        subject: "Your Google application update",
        body: "Going forward with other candidates.",
        sender: "team@example.com",
      },
      apps,
    );
    expect(res.applicationId).toBeNull();
    expect(res.confidence).toBe(0);
  });

  it("matches subdomains, hyphenated domains, and ATS senders", () => {
    const apps = [
      {
        id: "stripe-1",
        company: "Stripe",
        position: "Software Engineer",
        contacts: [],
      },
    ];
    const res = matchEmail(
      {
        subject: "Stripe Software Engineer interview",
        body: "Looking forward to speaking.",
        sender: "Talent <recruiting@careers.stripe-inc.com>",
      },
      apps,
    );
    expect(res.applicationId).toBe("stripe-1");
    expect(res.confidence).toBeGreaterThanOrEqual(65);
  });

  it("guards reschedule notices from being misclassified as rejections", () => {
    const result = classifyEmail({
      subject: "Quick reschedule for our interview",
      body: "Unfortunately we had to move our interview call to Friday due to a conflict.",
      sender: "recruiter@wayne.example",
    });
    expect(result.category).not.toBe("REJECTION");
    expect(result.category).toBe("INTERVIEW_REQUEST");
  });

  it("extracts natural-language recruiter dates and expanded meeting URLs", () => {
    const mail = {
      id: "m1",
      threadId: "t1",
      subject: "Interview confirmed",
      sender: "Taylor <taylor@stripe.com>",
      body: "Your system design interview is confirmed for Thursday, Oct 15, 2026 at 2:00 PM PT for 60 minutes. Join via https://coderpad.io/room-123",
      receivedAt: new Date("2026-10-01T12:00:00Z"),
    };
    const interview = emailActions(mail, "INTERVIEW_CONFIRMATION").find(
      (a) => a.kind === "interview",
    );
    expect(interview?.payload).toMatchObject({
      type: "System Design",
      timezone: "America/Los_Angeles",
      startsAt: "2026-10-15T21:00:00.000Z",
      duration: 60,
      meetingURL: "https://coderpad.io/room-123",
    });
  });

  it("strips scripts and styles and keeps newlines when parsing HTML MIME parts", () => {
    const html =
      "<html><head><style>.x{color:red}</style><script>alert(1)</script></head><body><p>Hello Bruce,</p><p>Interview confirmed.</p></body></html>";
    const text = extractPlainText({
      mimeType: "text/html",
      body: { data: Buffer.from(html, "utf8").toString("base64url") },
    });
    expect(text).not.toContain("alert(1)");
    expect(text).not.toContain("color:red");
    expect(text).toContain("Hello Bruce,\nInterview confirmed.");
  });
});

describe("single-source skill taxonomy", () => {
  it("normalizes expanded aliases and assigns accurate categories", () => {
    expect(canonicalSkill("k8s")).toBe("Kubernetes");
    expect(canonicalSkill("NextJS")).toBe("Next.js");
    expect(canonicalSkill("tailwind")).toBe("Tailwind CSS");
    expect(skillCategory("Terraform")).toBe("DevOps & Testing");
    expect(skillCategory("PyTorch")).toBe("Data & AI");
    expect(EXTRACTION_SKILL_TERMS.length).toBeGreaterThan(80);
  });
});

describe("ICS export and email templates", () => {
  it("generates valid RFC 5545 calendar output", () => {
    const ics = buildICS([
      {
        uid: "abc-1",
        title: "Technical interview · Wayne Enterprises",
        description: "System design, 45 min; bring notes",
        startsAt: "2026-10-15T21:00:00.000Z",
        durationMinutes: 45,
      },
      {
        uid: "dl-1",
        title: "Application deadline · Daily Planet",
        startsAt: "2026-10-20T12:00:00.000Z",
        allDay: true,
      },
    ]);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261015T210000Z");
    expect(ics).toContain("DTEND:20261015T214500Z");
    expect(ics).toContain("DTSTART;VALUE=DATE:20261020");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("formats drafts and compact salary ranges cleanly", () => {
    expect(
      draftFollowUpEmail({ company: "Wayne", position: "Staff Engineer" }).body,
    ).toContain("Wayne");
    expect(
      draftThankYouEmail({
        company: "Wayne",
        position: "Staff Engineer",
        interviewer: "Lucius Fox",
      }).body,
    ).toContain("Hi Lucius,");
    expect(formatSalaryRange(150000, 200000, "USD")).toContain("150K");
    expect(formatSalaryRange(null, null)).toBe("—");
  });
});
