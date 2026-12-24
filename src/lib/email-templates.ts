export function draftFollowUpEmail(input: {
  company: string;
  position: string;
  contactName?: string;
  userName?: string;
  appliedDate?: string | null;
}) {
  const greeting = input.contactName
    ? `Hi ${input.contactName.split(" ")[0]},`
    : `Hi ${input.company} Hiring Team,`;
  const when = input.appliedDate
    ? ` on ${new Date(input.appliedDate).toLocaleDateString("en-US", {
        month: "long",
        day: "numeric",
      })}`
    : "";
  return {
    subject: `Following up on my ${input.position} application`,
    body: `${greeting}

I hope your week is going well. I wanted to briefly follow up on my application for the ${input.position} role at ${input.company}${when}.

I remain very excited about the opportunity and would love to share any additional context or work samples if helpful. Thank you for your time and consideration.

Best regards,
${input.userName || "[Your Name]"}`,
  };
}

export function draftThankYouEmail(input: {
  company: string;
  position: string;
  interviewer?: string;
  interviewType?: string;
  userName?: string;
}) {
  const greeting = input.interviewer
    ? `Hi ${input.interviewer.split(" ")[0]},`
    : `Hi ${input.company} Team,`;
  const kind = input.interviewType
    ? `${input.interviewType.toLowerCase()} interview`
    : "interview";
  return {
    subject: `Thank you — ${input.position} ${kind}`,
    body: `${greeting}

Thank you for taking the time to speak with me today about the ${input.position} role at ${input.company}. I really enjoyed learning more about the team's priorities and how this role fits in.

Our conversation made me even more enthusiastic about contributing to [specific project or challenge discussed]. Please don't hesitate to reach out if there's anything else I can share as you move through next steps.

Best regards,
${input.userName || "[Your Name]"}`,
  };
}

export function formatSalaryRange(
  min?: number | null,
  max?: number | null,
  currency = "USD",
): string {
  if (min == null && max == null) return "—";
  const fmt = (amount: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currency || "USD",
      notation: amount >= 10000 ? "compact" : "standard",
      maximumFractionDigits: amount >= 10000 ? 0 : 0,
    }).format(amount);
  if (min != null && max != null) return `${fmt(min)} – ${fmt(max)}`;
  return fmt((min ?? max)!);
}
