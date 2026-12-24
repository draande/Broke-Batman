import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
let stopped = false;
const demoOnly = process.argv.includes("--demo-only");
process.on("SIGINT", () => {
  stopped = true;
});
process.on("SIGTERM", () => {
  stopped = true;
});
async function work() {
  const { db } = await import("@/server/db");
  const { runSyncJob } = await import("@/server/jobs/gmail-sync");
  const { pruneExpiredAuthRecords } = await import("@/server/auth");
  let lastPrune = 0;
  while (!stopped) {
    const now = Date.now();
    if (now - lastPrune > 3600000) {
      lastPrune = now;
      await pruneExpiredAuthRecords(new Date(now)).catch(() => {
        /* Transient cleanup error will retry next hour. */
      });
    }
    const jobs = await db.syncState.findMany({
      where: {
        ...(demoOnly ? { user: { emailConnection: { mode: "demo" } } } : {}),
        OR: [
          { status: "queued" },
          { status: "running", leaseUntil: { lt: new Date() } },
        ],
      },
      take: 10,
    });
    for (const job of jobs) await runSyncJob(job.userId, demoOnly);
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  await db.$disconnect();
}
work().catch(() => {
  console.error(
    "Mail worker stopped. Restart after checking database connectivity.",
  );
  process.exitCode = 1;
});
