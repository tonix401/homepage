import { type MatchRange } from "../utils/search";

/**
 * `text` with each matched range in a `<mark>`: how Quick Open and the Search
 * view show what a query found.
 */
export function Marked({ text, ranges }: { text: string; ranges: MatchRange[] }) {
  const pieces = [];
  let cursor = 0;
  for (const [index, range] of ranges.entries()) {
    if (range.start > cursor) pieces.push(text.slice(cursor, range.start));
    pieces.push(<mark key={index}>{text.slice(range.start, range.end)}</mark>);
    cursor = range.end;
  }
  if (cursor < text.length) pieces.push(text.slice(cursor));
  return pieces;
}
