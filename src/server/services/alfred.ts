import { z } from "zod";
import { db } from "@/server/db";
import { APIError } from "@/server/errors";
import { ownedApplication } from "@/server/repositories/applications";
import { canonicalSkill, matchScore } from "@/lib/skills-intelligence";
import { draftFollowUpEmail } from "@/lib/email-templates";

export const alfredRequestSchema = z.object({
  action: z.enum(["brief", "gaps", "tailor", "signal"]),
  resumeText: z.string().max(30000).optional(),
  bullet: z.string().max(1500).optional(),
  emailText: z.string().max(15000).optional(),
  consentExternalAI: z.boolean().default(false),
});

export type AlfredResult =
  | {
      action: "brief";
      provider: "local" | "ai";
      bullets: { label: string; text: string; missing?: boolean }[];
      note: string;
    }
  | {
      action: "gaps";
      provider: "local" | "ai";
      score: number | null;
      matched: string[];
      missingEvidence: string[];
      confirmedGaps: string[];
      phrases: string[];
      note: string;
    }
  | {
      action: "tailor";
      provider: "local" | "ai";
      original: string;
      suggested: string;
      reason: string;
      note: string;
    }
  | {
      action: "signal";
      provider: "local" | "ai";
      requests: string[];
      deadlines: string[];
      urgency: "Low" | "Moderate" | "High";
      toneLabel: string;
      quotes: string[];
      draft: { subject: string; body: string };
      note: string;
    };

function pickSentences(text: string, pattern: RegExp, limit = 2): string[] {
  if (!text) return [];
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 16 && s.length <= 260 && pattern.test(s))
    .slice(0, limit);
}

export async function askAlfred(
  userId: string,
  appId: string,
  rawInput: unknown,
): Promise<AlfredResult> {
  const input = alfredRequestSchema.parse(rawInput);
  const app = await ownedApplication(userId, appId);
  const [userSkills, profile, user] = await Promise.all([
    db.userSkill.findMany({ where: { userId } }),
    db.searchProfile.findUnique({ where: { userId } }),
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
  ]);

  const desc = app.jobDescription || "";
  const reqSkills = app.skills
    .filter((s) => !s.preferred)
    .map((s) => canonicalSkill(s.skill.name));
  const prefSkills = app.skills
    .filter((s) => s.preferred)
    .map((s) => canonicalSkill(s.skill.name));

  if (input.action === "brief") {
    const mission =
      pickSentences(
        desc,
        /\b(mission|about us|we build|our team|building|helping|purpose)\b/i,
        1,
      )[0] || "";
    const responsibilities = pickSentences(
      desc,
      /\b(you will|responsibilit|design|build|develop|architect|lead|own|maintain|ship)\b/i,
      2,
    ).join(" ");
    const requirements = [
      app.experienceRequirements || "",
      reqSkills.length ? `Required skills: ${reqSkills.join(", ")}.` : "",
      prefSkills.length ? `Preferred: ${prefSkills.join(", ")}.` : "",
    ]
      .filter(Boolean)
      .join(" ");

    return {
      action: "brief",
      provider: "local",
      bullets: [
        {
          label: "Company & Mission",
          text:
            mission ||
            "Not specified in the saved posting. Add a mission excerpt or check the company site.",
          missing: !mission,
        },
        {
          label: "Core Responsibilities",
          text:
            responsibilities ||
            "Not specified in the saved posting. Paste the full job description for a sharper brief.",
          missing: !responsibilities,
        },
        {
          label: "Key Requirements",
          text:
            requirements ||
            "No structured requirements saved yet. Add required skills or experience details.",
          missing: !requirements,
        },
      ],
      note: "Deterministic local summary generated from saved posting text. No external AI provider was called.",
    };
  }

  if (input.action === "gaps") {
    const resumeLower = (input.resumeText || "").toLowerCase();
    const score = matchScore(
      app.skills,
      userSkills,
      `${desc} ${app.experienceRequirements}`,
      profile?.experienceYears || 0,
      profile?.education || "",
    );
    const matched: string[] = [];
    const missingEvidence: string[] = [];
    const confirmedGaps: string[] = [];
    const phrases: string[] = [];

    for (const skill of reqSkills) {
      const inProfile = userSkills.some(
        (u) => canonicalSkill(u.name) === skill,
      );
      const inResume =
        resumeLower.length > 0 && resumeLower.includes(skill.toLowerCase());
      if (inProfile && (!resumeLower || inResume)) {
        matched.push(skill);
      } else if (inProfile && resumeLower && !inResume) {
        missingEvidence.push(skill);
        phrases.push(
          `"${skill}" is on your skills profile but not explicitly cited in the supplied resume excerpt.`,
        );
      } else if (!inProfile && inResume) {
        matched.push(skill);
        phrases.push(
          `"${skill}" appears in your supplied resume excerpt — consider adding it to your skills profile.`,
        );
      } else {
        confirmedGaps.push(skill);
        phrases.push(
          `Posting lists "${skill}" as required; no match found in your profile${resumeLower ? " or supplied resume" : ""}.`,
        );
      }
    }

    return {
      action: "gaps",
      provider: "local",
      score: score.score,
      matched,
      missingEvidence,
      confirmedGaps,
      phrases,
      note: "Descriptive alignment check only — does not predict hiring odds. No resume text left your server.",
    };
  }

  if (input.action === "tailor") {
    const original = (input.bullet || "").trim();
    if (!original) {
      throw new APIError(422, "Paste a resume bullet to tailor.");
    }
    const matchingPostingSkills = reqSkills.filter(
      (s) => !original.toLowerCase().includes(s.toLowerCase()),
    );
    const weakStarter = /^(worked on|helped with|responsible for|assisted)/i;
    let suggested = original.replace(weakStarter, "Delivered and maintained");
    const noteBits: string[] = [];
    if (weakStarter.test(original)) {
      noteBits.push("Replaced a passive starter with an ownership verb.");
    }
    if (matchingPostingSkills.length) {
      const hint = matchingPostingSkills.slice(0, 2).join(" and ");
      suggested = `${suggested.replace(/\.$/, "")} [if accurate: specify ${hint}].`;
      noteBits.push(
        `Highlighted posting terms (${hint}) as optional placeholders — only keep them if truly accurate.`,
      );
    }
    if (!noteBits.length) {
      noteBits.push(
        "Your bullet already avoids passive phrasing; add one concrete scope or outcome if you can verify it.",
      );
    }
    return {
      action: "tailor",
      provider: "local",
      original,
      suggested,
      reason: noteBits.join(" "),
      note: "Local phrasing review only — Alfred never invents metrics, credentials, or unverified experience.",
    };
  }

  // action === "signal"
  const emailText = (input.emailText || "").trim();
  if (!emailText) {
    throw new APIError(
      422,
      "Paste the recruiter email excerpt you want Alfred to analyze.",
    );
  }
  const requests = pickSentences(
    emailText,
    /\b(please|could you|can you|send|share|confirm|availability|complete|schedule|reply|let us know)\b/i,
    4,
  );
  const deadlines = pickSentences(
    emailText,
    /\b(deadline|by |before |due |within \d+|expires?|tomorrow|friday|monday|eod|end of day)\b/i,
    3,
  );
  const urgentMatch =
    /\b(asap|urgent|today|tomorrow|eod|24 hours|48 hours|expires?)\b/i.test(
      emailText,
    );
  const urgency: "Low" | "Moderate" | "High" = urgentMatch
    ? "High"
    : deadlines.length || requests.length >= 2
      ? "Moderate"
      : "Low";
  const toneLabel = /\b(excited|thrilled|delighted|impressed|great)\b/i.test(
    emailText,
  )
    ? "Warm / positive (uncertain heuristic)"
    : /\b(unfortunately|regret|unable)\b/i.test(emailText)
      ? "Polite / declining (uncertain heuristic)"
      : "Neutral / procedural (uncertain heuristic)";

  return {
    action: "signal",
    provider: "local",
    requests,
    deadlines,
    urgency,
    toneLabel,
    quotes: [...new Set([...requests, ...deadlines])].slice(0, 4),
    draft: draftFollowUpEmail({
      company: app.company,
      position: app.position,
      contactName: app.contacts[0]?.name,
      userName: user?.name || undefined,
      appliedDate: app.dateApplied?.toISOString() || null,
    }),
    note: input.consentExternalAI
      ? "External AI provider is not configured on this server; deterministic local signal reading was used instead."
      : "Deterministic local reading only. Tone is a rough heuristic, never a certainty.",
  };
}
