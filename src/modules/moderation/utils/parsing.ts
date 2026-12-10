export const MAX_REASON_LENGTH = 500;
export const MAX_TIMEOUT_MS = 28 * 24 * 60 * 60 * 1000;

export function parseUserId(value: string | undefined): string | null {
  if (!value) return null;
  const match = /^(?:<@!?(\d{17,20})>|(\d{17,20}))$/.exec(value);
  return match?.[1] ?? match?.[2] ?? null;
}

export function parseDuration(value: string | undefined): number | null {
  if (!value) return null;
  const match = /^(\d+)(s|m|h|d)$/i.exec(value);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = match[2]?.toLowerCase();
  const multiplier = unit === 's' ? 1000 : unit === 'm' ? 60_000 : unit === 'h' ? 3_600_000 : 86_400_000;
  const duration = amount * multiplier;
  return Number.isSafeInteger(duration) && duration > 0 && duration <= MAX_TIMEOUT_MS ? duration : null;
}

export function parseReason(args: string[], fallback: string): string {
  const reason = args.join(' ').trim() || fallback;
  if (reason.length > MAX_REASON_LENGTH) throw new Error(`Reasons must be ${MAX_REASON_LENGTH} characters or fewer.`);
  return reason;
}
