// Plain-code matching between uploaded documents and the documents a notice asks for.
const STOP = new Set(["the", "of", "a", "an", "and", "from", "for", "by", "certificate", "card", "copy", "document", "issued", "student", "s"]);

function tokens(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOP.has(t));
}

// Words that mean the same thing in common Indian student paperwork.
const SYNONYMS: Record<string, string> = {
  bonafide: "bonafide",
  bona: "bonafide",
  fide: "bonafide",
  study: "bonafide",
  marksheet: "marks",
  marks: "marks",
  mark: "marks",
  grade: "marks",
  transcript: "marks",
  income: "income",
  salary: "income",
  id: "identity",
  identity: "identity",
  aadhaar: "identity",
  caste: "caste",
  community: "caste",
  domicile: "domicile",
  residence: "domicile",
  nativity: "domicile",
};

function norm(s: string): Set<string> {
  return new Set(tokens(s).map((t) => SYNONYMS[t] ?? t));
}

/** Score 0..1 for how well an uploaded document type matches a required document name. */
export function matchScore(docType: string, required: string): number {
  const a = norm(docType);
  const b = norm(required);
  if (b.size === 0 || a.size === 0) {
    // Fall back to a plain comparison when every word was a stop word (e.g. "ID card").
    return docType.trim().toLowerCase() === required.trim().toLowerCase() ? 1 : 0;
  }
  let hit = 0;
  for (const t of b) if (a.has(t)) hit++;
  return hit / b.size;
}

/** Pick the best required document for an uploaded file, or null if nothing fits. */
export function bestMatch(docType: string, requiredDocs: string[]): string | null {
  let best: string | null = null;
  let bestScore = 0;
  for (const r of requiredDocs) {
    const s = matchScore(docType, r);
    if (s > bestScore) {
      best = r;
      bestScore = s;
    }
  }
  return bestScore >= 0.5 ? best : null;
}

/** Unique list of document names the rules talk about. */
export function requiredDocNames(rules: { document: string | null }[]): string[] {
  const seen = new Map<string, string>();
  for (const r of rules) {
    if (r.document && r.document.trim()) {
      const key = r.document.trim().toLowerCase();
      if (!seen.has(key)) seen.set(key, r.document.trim());
    }
  }
  return [...seen.values()];
}
