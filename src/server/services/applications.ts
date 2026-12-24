import { canonicalSkill } from "@/lib/skills-intelligence";
import { caseHealth } from "@/lib/case-health";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { applicationSchema } from "@/schemas/forms";
import { likelyDuplicate, normalize } from "@/lib/duplicates";
import { db } from "@/server/db";
import { APIError } from "@/server/errors";
import {
  applicationInclude,
  ownedApplication,
} from "@/server/repositories/applications";
export async function saveApplication(
  userId: string,
  input: unknown,
  id?: string,
) {
  const data = applicationSchema.parse(input);
  const old = id ? await ownedApplication(userId, id) : null;
  const status = await db.status.findUnique({ where: { id: data.statusId } });
  if (!status) throw new APIError(422, "Unknown status.");
  if (!id && !data.allowDuplicate) {
    // Narrow candidates with a lightweight projection before comparing descriptions.
    const existing = await db.application.findMany({
      where: {
        userId,
        OR: [
          { company: { equals: data.company, mode: "insensitive" } },
          ...(data.jobPostingURL
            ? [{ jobPostingURL: { equals: data.jobPostingURL } }]
            : []),
        ],
      },
      select: {
        id: true,
        company: true,
        position: true,
        jobPostingURL: true,
        jobDescription: true,
        createdAt: true,
        status: true,
        source: true,
      },
    });
    let candidates = existing;
    if (!candidates.length) {
      const lightweight = await db.application.findMany({
        where: { userId },
        select: {
          id: true,
          company: true,
          position: true,
          jobPostingURL: true,
          createdAt: true,
          status: true,
          source: true,
        },
      });
      const targetCompany = normalize(data.company);
      const sameCompanyIds = lightweight
        .filter((a) => normalize(a.company) === targetCompany)
        .map((a) => a.id);
      if (sameCompanyIds.length) {
        candidates = await db.application.findMany({
          where: { userId, id: { in: sameCompanyIds } },
          select: {
            id: true,
            company: true,
            position: true,
            jobPostingURL: true,
            jobDescription: true,
            createdAt: true,
            status: true,
            source: true,
          },
        });
      } else {
        candidates = lightweight.map((a) => ({ ...a, jobDescription: "" }));
      }
    }
    const duplicates = candidates.filter((a) => likelyDuplicate(data, a));
    if (duplicates.length)
      throw new APIError(
        409,
        "This case may already be in the Batcomputer.",
        duplicates.map((a) => ({
          id: a.id,
          company: a.company,
          position: a.position,
          status: a.status.label,
          source: a.source,
          age: Math.floor((Date.now() - +a.createdAt) / 86400000),
        })),
      );
  }
  const {
    requiredSkills,
    preferredSkills,
    notes,
    contactName,
    contactEmail,
    recruiterName,
    recruiterEmail,
    allowDuplicate: _allow,
    ...fields
  } = data;
  void _allow;
  if (!fields.dateApplied && !["saved", "preparing"].includes(fields.statusId))
    fields.dateApplied = new Date();
  return db.$transaction(async (tx) => {
    const app = old
      ? await tx.application.update({
          where: { id: old.id, userId },
          data: fields,
        })
      : await tx.application.create({ data: { ...fields, userId } });
    if (!old || old.statusId !== fields.statusId) {
      await tx.applicationStatusHistory.create({
        data: {
          applicationId: app.id,
          fromStatus: old?.statusId,
          toStatus: fields.statusId,
        },
      });
      await tx.activity.create({
        data: {
          applicationId: app.id,
          message: old
            ? `Status changed from ${old.status.label} to ${status.label}`
            : `Case opened · ${status.label}`,
        },
      });
    } else
      await tx.activity.create({
        data: { applicationId: app.id, message: "Case information updated" },
      });
    await tx.applicationSkill.deleteMany({ where: { applicationId: app.id } });
    const requiredSet = new Set(requiredSkills.map((s) => canonicalSkill(s)));
    const skillNames = [
      ...new Set(
        [...requiredSkills, ...preferredSkills].map((s) => canonicalSkill(s)),
      ),
    ];
    if (skillNames.length) {
      await tx.skill.createMany({
        data: skillNames.map((name) => ({ name })),
        skipDuplicates: true,
      });
      const skillRows = await tx.skill.findMany({
        where: { name: { in: skillNames } },
        select: { id: true, name: true },
      });
      await tx.applicationSkill.createMany({
        data: skillRows.map((skill) => ({
          applicationId: app.id,
          skillId: skill.id,
          preferred: !requiredSet.has(skill.name),
        })),
        skipDuplicates: true,
      });
    }
    if (notes) {
      await tx.note.create({ data: { applicationId: app.id, body: notes } });
      await tx.activity.create({
        data: { applicationId: app.id, message: "Note added" },
      });
    }
    for (const [name, email, role] of [
      [contactName, contactEmail, "Contact"],
      [recruiterName, recruiterEmail, "Recruiter"],
    ])
      if (name)
        await tx.contact.create({
          data: {
            applicationId: app.id,
            name,
            email: email || "",
            role: role!,
          },
        });
    return tx.application.findUniqueOrThrow({
      where: { id: app.id },
      include: applicationInclude,
    });
  });
}
export async function changeStatus(
  userId: string,
  id: string,
  statusId: string,
) {
  await ownedApplication(userId, id);
  const status = await db.status.findUnique({ where: { id: statusId } });
  if (!status) throw new APIError(422, "Unknown status.");
  return db.$transaction(async (tx) => {
    const app = await tx.application.findFirstOrThrow({
      where: { id, userId },
      include: { status: true },
    });
    if (app.statusId !== statusId) {
      await tx.application.update({
        where: { id, userId },
        data: {
          statusId,
          dateApplied:
            app.dateApplied ||
            (!["saved", "preparing"].includes(statusId) ? new Date() : null),
        },
      });
      await tx.applicationStatusHistory.create({
        data: {
          applicationId: id,
          fromStatus: app.statusId,
          toStatus: statusId,
        },
      });
      await tx.activity.create({
        data: {
          applicationId: id,
          message: `Status changed from ${app.status.label} to ${status.label}`,
        },
      });
    }
    return tx.application.findUniqueOrThrow({
      where: { id, userId },
      include: applicationInclude,
    });
  });
}
function buildApplicationWhere(
  userId: string,
  params: URLSearchParams,
): Prisma.ApplicationWhereInput {
  const q = (params.get("q") || "").slice(0, 200);
  const where: Prisma.ApplicationWhereInput = {
    userId,
    archivedAt:
      params.get("archived") === "all"
        ? undefined
        : params.get("archived") === "true"
          ? { not: null }
          : null,
  };
  if (q)
    where.OR = [
      ...[
        "company",
        "position",
        "jobDescription",
        "location",
        "source",
        "experienceRequirements",
      ].map((field) => ({ [field]: { contains: q, mode: "insensitive" } })),
      { notes: { some: { body: { contains: q, mode: "insensitive" } } } },
      {
        contacts: {
          some: {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
            ],
          },
        },
      },
      {
        skills: {
          some: { skill: { name: { contains: q, mode: "insensitive" } } },
        },
      },
    ];
  for (const field of [
    "statusId",
    "company",
    "location",
    "workMode",
    "employmentType",
    "source",
  ])
    if (params.get(field)) Object.assign(where, { [field]: params.get(field) });
  const category = params.get("category");
  if (category === "interview") {
    where.status = { category: { in: ["interview", "final"] } };
  } else if (category) {
    where.status = { category };
  }
  if (params.get("from") || params.get("to")) {
    const from = params.get("from") ? new Date(params.get("from")!) : undefined,
      to = params.get("to")
        ? new Date(`${params.get("to")}T23:59:59.999Z`)
        : undefined;
    if ((from && isNaN(+from)) || (to && isNaN(+to)))
      throw new APIError(422, "Invalid date filter");
    where.dateApplied = { gte: from, lte: to };
  }
  return where;
}

export async function listBoardApplications(
  userId: string,
  params: URLSearchParams,
) {
  const where = buildApplicationWhere(userId, params);
  const apps = await db.application.findMany({
    where,
    select: {
      id: true,
      company: true,
      position: true,
      statusId: true,
      status: true,
      location: true,
      workMode: true,
      employmentType: true,
      salaryMinimum: true,
      salaryMaximum: true,
      salaryCurrency: true,
      dateApplied: true,
      updatedAt: true,
      archivedAt: true,
      interviews: { select: { startsAt: true, outcome: true } },
      history: { select: { toStatus: true } },
    },
    orderBy: { updatedAt: "desc" },
    take: 500,
  });
  const [profile, pending] = await Promise.all([
    db.searchProfile.findUnique({ where: { userId } }),
    apps.length
      ? db.emailMessageMetadata.findMany({
          where: {
            userId,
            applicationId: { in: apps.map((a) => a.id) },
            actions: { some: { decision: "pending" } },
          },
          distinct: ["applicationId"],
          select: { applicationId: true },
        })
      : Promise.resolve([]),
  ]);
  const pendingIds = new Set(
    pending.map((m) => m.applicationId).filter((v): v is string => !!v),
  );
  return {
    items: apps.map(({ interviews, history, ...app }) => ({
      ...app,
      health: caseHealth(
        {
          statusId: app.statusId,
          dateApplied: app.dateApplied,
          interviews,
          history,
        },
        profile?.staleDays || 21,
        pendingIds.has(app.id),
      ),
    })),
    total: apps.length,
  };
}

export async function listApplications(
  userId: string,
  params: URLSearchParams,
) {
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(100000)
    .parse(params.get("page") || 1);
  const pageSize = z.coerce
    .number()
    .int()
    .min(1)
    .max(100)
    .parse(params.get("pageSize") || 20);
  const where = buildApplicationWhere(userId, params);
  const sort = z
    .enum([
      "company",
      "position",
      "createdAt",
      "dateApplied",
      "updatedAt",
      "salaryMaximum",
    ])
    .parse(params.get("sort") || "createdAt");
  const direction = z
    .enum(["asc", "desc"])
    .parse(params.get("direction") || "desc");
  const [items, total] = await db.$transaction([
    db.application.findMany({
      where,
      include: applicationInclude,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: [{ [sort]: direction }, { id: "asc" }],
    }),
    db.application.count({ where }),
  ]);
  const [profile, pending] = await Promise.all([
    db.searchProfile.findUnique({ where: { userId } }),
    db.emailMessageMetadata.findMany({
      where: {
        userId,
        applicationId: { in: items.map((a) => a.id) },
        actions: { some: { decision: "pending" } },
      },
      distinct: ["applicationId"],
      select: { applicationId: true },
    }),
  ]);
  const pendingIds = new Set(
    pending.map((m) => m.applicationId).filter((v): v is string => !!v),
  );
  return {
    items: items.map((a) => ({
      ...a,
      health: caseHealth(a, profile?.staleDays || 21, pendingIds.has(a.id)),
    })),
    total,
    page,
    pageSize,
    pages: Math.ceil(total / pageSize),
  };
}
