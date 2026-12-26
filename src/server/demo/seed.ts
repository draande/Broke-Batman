import { PrismaClient } from "@prisma/client";
import { statuses } from "@/lib/statuses";
import { demoMails } from "@/server/demo/mail-fixtures";
import { ingestMail } from "@/server/services/email-ingestion";

export async function ensureStatuses(client: PrismaClient) {
  for (const s of statuses)
    await client.status.upsert({ where: { id: s.id }, create: s, update: s });
}

export async function seedDemo(client: PrismaClient, userId: string) {
  await ensureStatuses(client);
  const companies = [
    "Wayne Enterprises",
    "LexCorp",
    "Queen Industries",
    "Kord Industries",
    "Daily Planet",
    "S.T.A.R. Labs",
  ];
  const stages = [
    "applied",
    "technical-interview",
    "saved",
    "rejected",
    "offer",
    "recruiter-screen",
    "final-round",
    "preparing",
    "ghosted",
    "phone-interview",
    "accepted",
    "withdrawn",
  ];
  const roles = [
    "Software Engineer",
    "Frontend Engineer",
    "Platform Engineer",
    "Backend Engineer",
  ];
  const demoSkillNames = ["TypeScript", "React", "PostgreSQL"];
  await client.skill.createMany({
    data: demoSkillNames.map((name) => ({ name })),
    skipDuplicates: true,
  });
  const skillRows = await client.skill.findMany({
    where: { name: { in: demoSkillNames } },
    select: { id: true, name: true },
  });

  const now = Date.now();
  const historyRows: {
    applicationId: string;
    fromStatus: string | null;
    toStatus: string;
    createdAt: Date;
  }[] = [];
  const activityRows: {
    applicationId: string;
    message: string;
    createdAt: Date;
  }[] = [];
  const appSkillRows: { applicationId: string; skillId: string }[] = [];
  const interviewRows: {
    applicationId: string;
    type: string;
    startsAt: Date;
    timezone: string;
    interviewer: string;
    preparationNotes: string;
  }[] = [];
  const followUpRows: {
    applicationId: string;
    title: string;
    dueAt: Date;
  }[] = [];
  const contactRows: {
    applicationId: string;
    name: string;
    email: string;
    role: string;
  }[] = [];
  const noteRows: { applicationId: string; body: string }[] = [];

  for (let i = 0; i < 24; i++) {
    const statusId = stages[i % stages.length];
    const applied = !["saved", "preparing"].includes(statusId);
    const dateApplied = applied
      ? new Date(now - (i < 7 ? i : i * 2) * 86400000)
      : null;
    const createdAt = new Date(now - (i + 1) * 2 * 86400000);
    const company = companies[i % 6];
    const role = roles[i % 4];
    const app = await client.application.create({
      data: {
        userId,
        company,
        position: role + (i >= 12 ? " II" : ""),
        location: ["Gotham City, NJ", "New York, NY", "Remote, US"][i % 3],
        workMode: ["Remote", "Hybrid", "On-site"][i % 3],
        employmentType: i % 7 === 0 ? "Internship" : "Full-time",
        salaryMinimum: 110000 + i * 2000,
        salaryMaximum: 160000 + i * 2000,
        statusId,
        source: ["Direct", "Referral", "LinkedIn", "Job board"][i % 4],
        dateApplied,
        createdAt,
        jobDescription: `${company} is looking for a ${role}. Build dependable services for our research division. Required: TypeScript, React, PostgreSQL, automated testing, and collaborative code reviews. Preferred: Docker and AWS. 3+ years of software engineering experience. A competitive salary, flexible working hours, and no requirement to patrol rooftops.`,
        experienceRequirements: "3+ years of software engineering experience",
        applicationDeadline:
          i % 5 === 0 ? new Date(now + (i + 2) * 86400000) : null,
      },
    });
    const path = applied
      ? [
          "saved",
          "applied",
          ...(!["applied", "withdrawn", "ghosted", "rejected"].includes(
            statusId,
          )
            ? ["recruiter-screen"]
            : []),
          ...(statusId === "offer" || statusId === "accepted"
            ? ["technical-interview", "final-round"]
            : []),
          ...(statusId === "applied" ? [] : [statusId]),
        ]
      : [statusId];
    const unique = [...new Set(path)];
    for (let j = 0; j < unique.length; j++) {
      const at = new Date(
        j === 0
          ? createdAt.getTime()
          : j === 1
            ? dateApplied!.getTime()
            : dateApplied!.getTime() +
              ((now - dateApplied!.getTime()) * (j - 1)) /
                Math.max(1, unique.length - 2),
      );
      historyRows.push({
        applicationId: app.id,
        fromStatus: j ? unique[j - 1] : null,
        toStatus: unique[j],
        createdAt: at,
      });
      activityRows.push({
        applicationId: app.id,
        message: j
          ? `Moved to ${statuses.find((s) => s.id === unique[j])?.label}`
          : "Case opened",
        createdAt: at,
      });
    }
    for (const skill of skillRows) {
      appSkillRows.push({ applicationId: app.id, skillId: skill.id });
    }
    if (
      [
        "technical-interview",
        "recruiter-screen",
        "final-round",
        "phone-interview",
      ].includes(statusId)
    )
      interviewRows.push({
        applicationId: app.id,
        type: statusId === "technical-interview" ? "Technical" : "Recruiter",
        startsAt: new Date(now + ((i % 4) + 1) * 86400000),
        timezone: "America/Los_Angeles",
        interviewer: "Alex Morgan",
        preparationNotes:
          "Review the team mission and prepare two project stories.",
      });
    if (i % 4 === 0 && applied)
      followUpRows.push({
        applicationId: app.id,
        title: "Check in with the recruiter",
        dueAt: new Date(now + ((i % 3) - 1) * 86400000),
      });
    if (i % 3 === 0) {
      contactRows.push({
        applicationId: app.id,
        name: "Alex Morgan",
        email: `recruiting@${company.toLowerCase().replace(/ /g, "")}.example`,
        role: "Recruiter",
      });
      noteRows.push({
        applicationId: app.id,
        body: "Interested in the engineering culture. Ask about mentorship and deployment ownership.",
      });
    }
  }

  await client.$transaction([
    client.applicationStatusHistory.createMany({ data: historyRows }),
    client.activity.createMany({ data: activityRows }),
    client.applicationSkill.createMany({ data: appSkillRows }),
    client.interview.createMany({ data: interviewRows }),
    client.followUp.createMany({ data: followUpRows }),
    client.contact.createMany({ data: contactRows }),
    client.note.createMany({ data: noteRows }),
    client.userSkill.createMany({
      data: [
        { userId, name: "TypeScript", proficiency: "Strong" },
        { userId, name: "React", proficiency: "Proficient" },
        { userId, name: "PostgreSQL", proficiency: "Proficient" },
        { userId, name: "Docker", proficiency: "Familiar" },
        { userId, name: "Amazon Web Services", proficiency: "Learning" },
      ],
      skipDuplicates: true,
    }),
    client.searchProfile.upsert({
      where: { userId },
      create: {
        userId,
        experienceYears: 3,
        education: "Bachelor",
        staleDays: 21,
      },
      update: {},
    }),
  ]);
}

export async function seedDemoInbox(client: PrismaClient, userId: string) {
  await client.emailConnection.upsert({
    where: { userId },
    create: {
      userId,
      mode: "demo",
      account: "Demo inbox · fictional messages",
      state: "connected",
    },
    update: { mode: "demo", state: "connected" },
  });
  const matchableApps = await client.application.findMany({
    where: { userId },
    select: {
      id: true,
      company: true,
      position: true,
      jobPostingURL: true,
      contacts: { select: { email: true } },
    },
  });
  for (const mail of demoMails()) {
    await ingestMail(userId, mail, true, matchableApps);
  }
}
