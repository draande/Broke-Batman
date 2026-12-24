/**
 * Display-only masking helpers for Stealth Mode (screen sharing).
 * Never mutates underlying records or database state.
 */
function shortHash(value: string): string {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs((hash % 900) + 100).toString(10);
}

export function maskCompany(name: string, enabled: boolean): string {
  if (!enabled || !name) return name;
  return `Entity ${shortHash(name)}`;
}

export function maskPosition(position: string, enabled: boolean): string {
  if (!enabled || !position) return position;
  return "Protected Role";
}

export function maskPerson(name: string, enabled: boolean): string {
  if (!enabled || !name) return name;
  return `Contact ${shortHash(name)}`;
}

export function maskEmail(email: string, enabled: boolean): string {
  if (!enabled || !email) return email;
  return `redacted-${shortHash(email)}@masked.invalid`;
}

export function maskSalary(value: string, enabled: boolean): string {
  if (!enabled || !value || value === "—") return value;
  return "••••••";
}

export function maskText(value: string, enabled: boolean): string {
  if (!enabled || !value) return value;
  return "Content hidden while Stealth Mode is active.";
}

export function maskURL(
  value: string | null | undefined,
  enabled: boolean,
): string {
  if (!enabled || !value) return value || "";
  return "https://redacted.invalid/•••";
}

export function maskInitials(name: string, enabled: boolean): string {
  if (!enabled) {
    return (
      name
        .split(" ")
        .map((w) => w[0])
        .slice(0, 2)
        .join("") || "?"
    );
  }
  return "••";
}
