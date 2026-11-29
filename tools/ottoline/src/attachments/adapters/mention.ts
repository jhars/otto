/**
 * Shared @mention detection for provider adapters.
 *
 * OttoLine only acts on messages that address it, the same way Cursor Cloud
 * Agents only fire on `@cursor`. We recognize `@otto` / `@ottoline` (plain or
 * as a Teams `<at>…</at>` entity) and return the remaining instruction text.
 */

const MENTION_NAMES = ['ottoline', 'otto'];

/** Teams renders mentions as `<at>Otto</at>` entities inside the message text. */
function stripAtTags(text: string): string {
  return text.replace(/<at>(.*?)<\/at>/gi, '$1');
}

export interface MentionResult {
  /** True if the text addresses OttoLine. */
  mentioned: boolean;
  /** The instruction with the mention token removed and trimmed. */
  rest: string;
}

/**
 * Detect whether `text` mentions OttoLine and strip the mention token.
 * Matches `@otto`, `@ottoline`, or a bare leading `otto`/`ottoline` (as a Teams
 * `<at>` entity resolves to the plain name).
 */
export function detectMention(text: string): MentionResult {
  const flat = stripAtTags(text ?? '').trim();
  for (const name of MENTION_NAMES) {
    const re = new RegExp(`(^|\\s)@?${name}\\b[:,]?`, 'i');
    const m = re.exec(flat);
    if (m) {
      const rest = (flat.slice(0, m.index) + flat.slice(m.index + m[0].length)).trim();
      return { mentioned: true, rest };
    }
  }
  return { mentioned: false, rest: flat };
}
