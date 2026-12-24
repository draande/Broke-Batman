export type CalendarEvent = {
  uid: string;
  title: string;
  description?: string;
  location?: string;
  url?: string;
  startsAt: Date | string;
  durationMinutes?: number;
  allDay?: boolean;
};

function escapeICS(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function foldLine(line: string): string {
  if (line.length <= 75) return line;
  const parts: string[] = [];
  for (let i = 0; i < line.length; i += 73) {
    parts.push(i === 0 ? line.slice(i, i + 75) : ` ${line.slice(i, i + 73)}`);
    if (i === 0) i += 2;
  }
  return parts.join("\r\n");
}

function formatUTC(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}/, "");
}

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10).replace(/-/g, "");
}

export function buildICS(
  events: CalendarEvent[],
  calendarName = "Broke Batman Missions",
): string {
  const stamp = formatUTC(new Date());
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Broke Batman//Job Search Command Center//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeICS(calendarName)}`,
  ];

  for (const event of events) {
    const start =
      typeof event.startsAt === "string"
        ? new Date(event.startsAt)
        : event.startsAt;
    if (isNaN(start.getTime())) continue;

    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${escapeICS(event.uid)}@broke-batman.local`);
    lines.push(`DTSTAMP:${stamp}`);

    if (event.allDay) {
      const end = new Date(start.getTime() + 86400000);
      lines.push(`DTSTART;VALUE=DATE:${formatDateOnly(start)}`);
      lines.push(`DTEND;VALUE=DATE:${formatDateOnly(end)}`);
    } else {
      const durationMs = (event.durationMinutes || 45) * 60000;
      const end = new Date(start.getTime() + durationMs);
      lines.push(`DTSTART:${formatUTC(start)}`);
      lines.push(`DTEND:${formatUTC(end)}`);
    }

    lines.push(`SUMMARY:${escapeICS(event.title)}`);
    if (event.description) {
      lines.push(`DESCRIPTION:${escapeICS(event.description)}`);
    }
    if (event.location) {
      lines.push(`LOCATION:${escapeICS(event.location)}`);
    }
    if (event.url) {
      lines.push(`URL:${escapeICS(event.url)}`);
    }
    lines.push("END:VEVENT");
  }

  lines.push("END:VCALENDAR");
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
