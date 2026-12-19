/**
 * Turns a raw failure message into something a visitor can act on.
 * Messages already written for people pass through; technical ones are replaced,
 * and every replacement names a next step.
 */
export type FriendlyErrorKind = "network" | "permission" | "duplicate" | "generic";

const NETWORK = /failed to fetch|networkerror|load failed|network request failed|timeout|timed out/i;
const PERMISSION = /row-level security|permission denied|not authorized|unauthorized|jwt|not authenticated|forbidden/i;
const DUPLICATE = /duplicate key|already exists|unique constraint/i;
const TECHNICAL = /\b(error|invalid|failed|violates|unexpected|cannot|undefined|null|exception|constraint|relation|column|function|syntax|schema)\b/i;
const VAGUE = /^(wystąpił błąd|błąd|error|coś poszło nie tak)[.!]?$/i;
const POLISH = /[ąćęłńóśźż]/i;

/** Returns the kind of replacement a message needs, or null when it can be shown as written. */
export function classifyError(message: unknown): FriendlyErrorKind | null {
  if (typeof message !== "string" || !message.trim()) return "generic";
  const text = message.trim();
  if (VAGUE.test(text)) return "generic";
  if (NETWORK.test(text)) return "network";
  if (PERMISSION.test(text)) return "permission";
  if (DUPLICATE.test(text)) return "duplicate";
  if (!POLISH.test(text) && TECHNICAL.test(text)) return "generic";
  return null;
}
