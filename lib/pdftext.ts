// Reads the text layer of a PDF (server side) and checks that Claude's quotes really appear in it.
import { extractText, getDocumentProxy } from "unpdf";

export async function pdfPages(bytes: Uint8Array): Promise<string[] | null> {
  try {
    const pdf = await getDocumentProxy(bytes);
    const { text } = await extractText(pdf, { mergePages: false });
    const total = text.join(" ").replace(/\s+/g, "");
    // A scanned PDF has (almost) no text layer. Then we can't verify quotes.
    return total.length > 50 ? text : null;
  } catch {
    return null;
  }
}

function squash(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^a-z0-9]+/g, "");
}

/** true = found, false = not found. Ignores spacing, case and punctuation. */
export function quoteFound(quote: string, pages: string[]): boolean {
  const q = squash(quote);
  if (q.length < 8) return false;
  const all = squash(pages.join(" "));
  if (all.includes(q)) return true;
  // Allow an ellipsis-shortened quote: every long chunk must be present.
  const parts = quote.split(/\.\.\.|…/).map(squash).filter((p) => p.length >= 8);
  return parts.length > 1 && parts.every((p) => all.includes(p));
}
