/**
 * Strip HTML tags, decode the entities WP commonly emits, remove emoji, then
 * collapse whitespace. Used everywhere we feed WP-rendered text (title,
 * excerpt, category name) into our renderer or alt-text.
 *
 * Emoji removal uses Unicode property escape `Extended_Pictographic` plus the
 * zero-width joiner and variation selector that combine emoji into compound
 * sequences. This will also strip ©, ®, ™ — fine for our content; revisit
 * if those ever appear in a title we want to preserve.
 */
const EMOJI_RE = /[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu;
// Punctuation left dangling after emoji removal often looks like ":   :" or ", ,".
const ORPHANED_PUNCT_RE = /\s+([:;,.!?])(?=\s|$)/g;
const REPEATED_PUNCT_RE = /([:;,.!?])\s*\1+/g;

export function stripTags(s: string): string {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#8211;/g, "–")
    .replace(/&#8212;/g, "—")
    .replace(/&#8216;/g, "'")
    .replace(/&#8217;/g, "'")
    .replace(/&#8220;/g, "“")
    .replace(/&#8221;/g, "”")
    .replace(/&hellip;/g, "…")
    .replace(EMOJI_RE, "")
    .replace(REPEATED_PUNCT_RE, "$1")
    .replace(ORPHANED_PUNCT_RE, "$1")
    .replace(/\s+/g, " ")
    .trim();
}
