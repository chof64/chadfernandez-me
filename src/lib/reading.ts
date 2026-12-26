import type { PortableTextBlock } from "emdash";
import { extractPlainText } from "emdash";

const WORDS_PER_MINUTE = 200;
const WHITESPACE_RE = /\s+/u;

/** Estimated read time label ("1 min", "4 min") for CMS content. */
export function readTimeLabel(
  content: PortableTextBlock[] | string | null | undefined
): string {
  const words = extractPlainText(content)
    .split(WHITESPACE_RE)
    .filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / WORDS_PER_MINUTE));
  return `${minutes} min`;
}
