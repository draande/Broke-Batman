import { zonedDateTimeToISO } from "@/lib/timezone";

export const categories = [
  "APPLICATION_CONFIRMATION",
  "ONLINE_ASSESSMENT",
  "RECRUITER_MESSAGE",
  "INTERVIEW_REQUEST",
  "INTERVIEW_CONFIRMATION",
  "FOLLOW_UP",
  "REJECTION",
  "OFFER",
  "APPLICATION_UPDATE",
  "UNKNOWN",
] as const;

export type MailInput = {
  id: string;
  threadId: string;
  subject: string;
  sender: string;
  body: string;
  receivedAt: Date;
  demo?: boolean;
};

const ATS_DOMAINS = new Set([
  "greenhouse.io",
  "greenhouse-mail.io",
  "lever.co",
  "hire.lever.co",
  "ashbyhq.com",
  "myworkdayjobs.com",
  "myworkday.com",
  "smartrecruiters.com",
  "icims.com",
  "jobvite.com",
  "workable.com",
  "breezy.hr",
  "rippling.com",
  "recruitee.com",
  "jazzhr.com",
  "bamboohr.com",
  "linkedin.com",
]);

const TZ_ABBREVS: Record<string, string> = {
  PT: "America/Los_Angeles",
  PST: "America/Los_Angeles",
  PDT: "America/Los_Angeles",
  MT: "America/Denver",
  MST: "America/Denver",
  MDT: "America/Denver",
  CT: "America/Chicago",
  CST: "America/Chicago",
  CDT: "America/Chicago",
  ET: "America/New_York",
  EST: "America/New_York",
  EDT: "America/New_York",
  UTC: "UTC",
  GMT: "UTC",
  BST: "Europe/London",
  CET: "Europe/Berlin",
  CEST: "Europe/Berlin",
  IST: "Asia/Kolkata",
};

const MONTHS: Record<string, number> = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function hasWholePhrase(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return new RegExp(`(?:^| )${escapeRegex(needle)}(?: |$)`).test(haystack);
}

function domainMatchesCompany(senderDomain: string, companyNorm: string) {
  if (!senderDomain || !companyNorm) return false;
  const compact = companyNorm.replace(/ /g, "");
  if (compact.length < 2) return false;
  const lower = senderDomain.toLowerCase();
  if (ATS_DOMAINS.has(lower)) return false;
  const parts = lower.split(".");
  // Drop TLD (and ccTLD secondary like co.uk) and check remaining labels/hyphen parts.
  const hostLabels = parts.slice(0, Math.max(1, parts.length - 1));
  return hostLabels.some((label) => {
    const collapsed = label.replace(/-/g, "");
    return (
      collapsed === compact ||
      label.split("-").some((seg) => seg.length >= 2 && seg === compact)
    );
  });
}

function isATSSender(senderDomain: string): boolean {
  const lower = senderDomain.toLowerCase();
  for (const ats of ATS_DOMAINS) {
    if (lower === ats || lower.endsWith(`.${ats}`)) return true;
  }
  return false;
}

function parseNaturalDateTime(
  text: string,
  referenceDate: Date,
): { iso: string; timezone: string } | null {
  const iso = text.match(
    /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})/,
  )?.[0];
  const iana = text.match(
    /\b(?:America|Europe|Asia|Australia|Pacific|Africa)\/[A-Za-z_]+(?:\/[A-Za-z_]+)?\b/,
  )?.[0];
  if (iso && !isNaN(Date.parse(iso))) {
    return { iso, timezone: iana || "UTC" };
  }

  // Natural recruiter format e.g. "Thursday, Oct 15 at 2:00 PM PT" or "October 20, 2026 at 10:30am EST"
  const nat = text.match(
    /\b(?:(?:Mon|Tue|Tues|Wed|Thu|Thur|Thurs|Fri|Sat|Sun)[a-z]*,?\s+)?(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?(?:\s+(?:at|@)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s+(PT|PST|PDT|MT|MST|MDT|CT|CST|CDT|ET|EST|EDT|UTC|GMT|BST|CET|CEST|IST))?)?/i,
  );
  if (!nat) return null;

  const month = MONTHS[nat[1].toLowerCase()];
  const day = Number(nat[2]);
  if (!month || day < 1 || day > 31) return null;

  const refYear = referenceDate.getUTCFullYear();
  let year = nat[3] ? Number(nat[3]) : refYear;
  const hasTime = !!nat[4];
  let hour = hasTime ? Number(nat[4]) : 17; // Default to 5pm if date-only deadline
  const minute = nat[5] ? Number(nat[5]) : 0;
  const meridiem = nat[6]?.toLowerCase();
  if (meridiem === "pm" && hour < 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return null;

  const tzAbbrev = nat[7]?.toUpperCase();
  const timezone = iana || (tzAbbrev && TZ_ABBREVS[tzAbbrev]) || "UTC";

  // Infer next year only when no explicit year was given and date is > 14 days in the past.
  if (!nat[3]) {
    const tentative = new Date(Date.UTC(year, month - 1, day, hour, minute));
    if (tentative.getTime() < referenceDate.getTime() - 14 * 86400000) {
      year += 1;
    }
  }

  const localStr = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  const resolved = zonedDateTimeToISO(localStr, timezone);
  return resolved ? { iso: resolved, timezone } : null;
}

export function classifyEmail(
  mail: Pick<MailInput, "subject" | "body" | "sender">,
) {
  const text = `${mail.subject}\n${mail.body}`;
  const isRescheduleGuard =
    /(?:reschedul|move(?:d)? (?:our|your|the) (?:call|interview|chat)|push(?:ed)? back|need to shift|running (?:a few minutes )?late)/i.test(
      text,
    ) &&
    !/(?:not|won.t|unable to) (?:be )?(?:moving|move|proceed)|other candidates|decided not to/i.test(
      text,
    );

  const rules: [(typeof categories)[number], RegExp][] = [
    [
      "REJECTION",
      isRescheduleGuard
        ? /(?!)/ // disabled when email is clearly a reschedule notice
        : /(?:not|won.t|unable to|decided not to) (?:be )?(?:moving|move|proceed)(?: forward)?|other candidates|unfortunately.{0,90}(?:application|position|role|candidacy|not (?:a fit|selected|moving))/i,
    ],
    [
      "OFFER",
      /(?:pleased|delighted|happy|excited) to (?:extend|offer)|offer (?:of employment|letter)|employment offer/i,
    ],
    [
      "ONLINE_ASSESSMENT",
      /online assessment|coding (?:assessment|challenge|test)|take.?home (?:assignment|challenge|project)|complete.{0,50}assessment/i,
    ],
    [
      "INTERVIEW_CONFIRMATION",
      /interview (?:confirmed|confirmation|scheduled|booked)|confirmed.{0,50}interview|calendar invite.{0,40}interview/i,
    ],
    [
      "INTERVIEW_REQUEST",
      /interview|availability.{0,60}(?:call|meet|chat)|schedule.{0,50}(?:call|conversation|chat)|reschedule.{0,40}(?:interview|call)/i,
    ],
    [
      "APPLICATION_CONFIRMATION",
      /(?:received|thank you for|thanks for).{0,60}(?:application|applying)|application.{0,30}received|successfully submitted/i,
    ],
    [
      "RECRUITER_MESSAGE",
      /recruiter|talent acquisition|recruiting team|hiring manager|opportunity.{0,50}(?:role|position)/i,
    ],
    ["FOLLOW_UP", /following up|follow.up.{0,50}(?:application|interview)/i],
    [
      "APPLICATION_UPDATE",
      /application status|application update|hiring process/i,
    ],
  ];
  const category = rules.find(([, r]) => r.test(text))?.[0] || "UNKNOWN";
  return {
    category,
    confidence: category === "UNKNOWN" ? 0 : 75,
    reason:
      category === "UNKNOWN"
        ? "No job-search rule matched"
        : isRescheduleGuard && category.startsWith("INTERVIEW")
          ? "Deterministic phrase match (reschedule detected); review before acting"
          : "Deterministic phrase match; review the original email before acting",
  };
}

export function matchEmail(
  mail: Pick<MailInput, "subject" | "body" | "sender">,
  apps: {
    id: string;
    company: string;
    position: string;
    jobPostingURL?: string | null;
    contacts: { email: string }[];
  }[],
) {
  const combinedRaw = `${mail.subject} ${mail.body}`;
  const text = normalize(combinedRaw);
  const textTokens = new Set(text.split(" ").filter(Boolean));
  const sender = mail.sender.toLowerCase();
  const domain = sender.match(/@([^>\s"]+)/)?.[1]?.replace(/[.,;]+$/, "") || "";
  const bodyLower = mail.body.toLowerCase();
  const viaATS = isATSSender(domain);

  const ranked = apps
    .map((a) => {
      const reasons: string[] = [];
      let confidence = 0;
      const companyNorm = normalize(a.company);
      if (companyNorm && hasWholePhrase(text, companyNorm)) {
        confidence += companyNorm.length <= 2 ? 25 : 40;
        reasons.push("Company appears in message");
      }
      if (domainMatchesCompany(domain, companyNorm)) {
        confidence += 20;
        reasons.push("Sender domain matches company");
      } else if (viaATS && companyNorm && hasWholePhrase(text, companyNorm)) {
        confidence += 10;
        reasons.push("Sent via applicant tracking system");
      }
      const words = normalize(a.position)
        .split(" ")
        .filter((w) => w.length > 2);
      if (words.length) {
        const matchedWords = words.filter((w) => textTokens.has(w)).length;
        if (matchedWords > 0) {
          confidence += Math.round((matchedWords / words.length) * 25);
          reasons.push("Role words match");
        }
      }
      if (
        a.contacts.some(
          (c) => c.email && sender.includes(c.email.toLowerCase()),
        )
      ) {
        confidence += 30;
        reasons.push("Known recruiter email");
      }
      if (
        a.jobPostingURL &&
        bodyLower.includes(a.jobPostingURL.toLowerCase())
      ) {
        confidence += 40;
        reasons.push("Exact posting URL");
      }
      if (a.id && mail.body.includes(a.id)) {
        confidence += 65;
        reasons.push("Exact case reference ID");
      }
      if (a.jobPostingURL) {
        try {
          const url = new URL(a.jobPostingURL);
          const ids = ["jobId", "job_id", "gh_jid", "requisitionId", "jk"]
            .map((k) => url.searchParams.get(k))
            .filter((v): v is string => !!v);
          const pathId = url.pathname.split("/").filter(Boolean).at(-1);
          if (pathId && /\d{4,}/.test(pathId)) ids.push(pathId);
          if (ids.some((id) => bodyLower.includes(id.toLowerCase()))) {
            confidence += 35;
            reasons.push("Posting job identifier appears in message");
          }
        } catch {
          /* Existing invalid legacy URLs contribute no evidence. */
        }
      }
      return {
        applicationId: a.id,
        confidence: Math.min(100, confidence),
        reasons,
      };
    })
    .sort((a, b) => b.confidence - a.confidence);

  const best = ranked[0];
  const ambiguous =
    !!best && !!ranked[1] && best.confidence - ranked[1].confidence < 15;
  return {
    applicationId:
      best && best.confidence >= 65 && !ambiguous ? best.applicationId : null,
    confidence: best?.confidence || 0,
    reasons: [
      ...(best?.reasons || []),
      ...(ambiguous ? ["Multiple cases match; choose a case"] : []),
    ],
  };
}

export function emailActions(mail: MailInput, category: string) {
  const actions: {
    kind: string;
    payload: Record<string, string | number | null>;
  }[] = [];
  const status: Record<string, string> = {
    APPLICATION_CONFIRMATION: "applied",
    ONLINE_ASSESSMENT: "oa",
    INTERVIEW_REQUEST: "recruiter-screen",
    INTERVIEW_CONFIRMATION: "technical-interview",
    REJECTION: "rejected",
    OFFER: "offer",
  };
  if (status[category])
    actions.push({ kind: "status", payload: { statusId: status[category] } });

  const url = mail.body.match(
    /https:\/\/(?:[\w-]+\.)?(?:zoom\.us|meet\.google\.com|teams\.microsoft\.com|webex\.com|coderpad\.io|hackerrank\.com|karat\.io|calendly\.com|ashbyhq\.com|greenhouse\.io)\/[^\s<>)"']+/i,
  )?.[0];

  const iana = mail.body.match(
    /\b(?:America|Europe|Asia|Australia|Pacific|Africa)\/[A-Za-z_]+(?:\/[A-Za-z_]+)?\b/,
  )?.[0];

  if (category.startsWith("INTERVIEW")) {
    const parsedTime = parseNaturalDateTime(mail.body, mail.receivedAt);
    actions.push({
      kind: "interview",
      payload: {
        startsAt: parsedTime?.iso || null,
        timezone: parsedTime?.timezone || iana || "UTC",
        type: /system design/i.test(mail.body)
          ? "System Design"
          : /behavioral/i.test(mail.body)
            ? "Behavioral"
            : /hiring manager/i.test(mail.body)
              ? "Hiring Manager"
              : /technical|coding|pair/i.test(mail.body)
                ? "Technical"
                : /onsite|panel/i.test(mail.body)
                  ? "Onsite"
                  : /final/i.test(mail.body)
                    ? "Final"
                    : "Recruiter",
        meetingURL: url || null,
        duration: Number(
          mail.body.match(/(\d+)\s*(?:minutes?|mins?)\b/i)?.[1] || 30,
        ),
      },
    });
  }

  if (
    [
      "RECRUITER_MESSAGE",
      "INTERVIEW_REQUEST",
      "INTERVIEW_CONFIRMATION",
    ].includes(category)
  ) {
    const email = mail.sender.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
    if (email && !/no.?reply|notifications|donotreply/i.test(email))
      actions.push({
        kind: "contact",
        payload: {
          email: email.toLowerCase(),
          name: mail.sender.split("<")[0].replace(/"/g, "").trim() || email,
          role: "Recruiter",
        },
      });
  }

  const deadlineClause = mail.body.match(
    /(?:deadline|due by|complete by|expires?(?: on)?|submit by)[:\s]+([^\n.]+)/i,
  )?.[1];
  const parsedDeadline = deadlineClause
    ? parseNaturalDateTime(deadlineClause, mail.receivedAt)
    : null;
  if (category === "ONLINE_ASSESSMENT" && parsedDeadline)
    actions.push({
      kind: "assessment",
      payload: {
        dueAt: parsedDeadline.iso,
        title: "Complete online assessment",
      },
    });

  if (
    /availability/i.test(mail.body) &&
    ["RECRUITER_MESSAGE", "INTERVIEW_REQUEST"].includes(category)
  )
    actions.push({
      kind: "followup",
      payload: {
        title: "Reply with interview availability",
        dueAt: new Date(+mail.receivedAt + 86400000).toISOString(),
      },
    });
  return actions;
}
