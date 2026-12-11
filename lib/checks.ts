// The five checks. Plain code, no AI: the same input always gives the same answer.
// Runs in the browser, so "Check again" is instant after a student fixes a file.
import type { CheckResult, Rule, StudentDoc } from "./types";
import { requiredDocNames } from "./match";

const label = (d: StudentDoc) => d.matchedAs || d.doc_type || d.fileName;

function normName(n: string): string {
  return n
    .toLowerCase()
    .replace(/[.,'`’\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
const sortedWords = (n: string) => normName(n).split(" ").sort().join(" ");

function fmtDate(iso: string | null): string {
  if (!iso) return "unknown date";
  const d = new Date(iso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function quoteOf(rule: Rule | undefined) {
  return {
    quote: rule?.quote ?? null,
    page: rule?.page ?? null,
    verified: rule?.verified ?? null,
  };
}

function sameDoc(d: StudentDoc, name: string) {
  return (d.matchedAs ?? "").trim().toLowerCase() === name.trim().toLowerCase();
}

// 1. Same name on every document
function nameCheck(rules: Rule[], docs: StudentDoc[]): CheckResult {
  const rule = rules.find((r) => r.type === "name");
  const base = { id: "name", check: "name" as const, title: "Same name on all documents", ...quoteOf(rule) };
  const named = docs.filter((d) => d.name && d.name.trim());
  if (named.length < 2) {
    return { ...base, status: "yellow", message: "Fewer than two documents show a name, so I couldn't compare them.", fix: "Check the name on each document yourself." };
  }
  // Most common spelling = the one we treat as correct.
  const counts = new Map<string, { n: number; text: string }>();
  for (const d of named) {
    const k = normName(d.name!);
    const c = counts.get(k) ?? { n: 0, text: d.name!.trim() };
    c.n++;
    counts.set(k, c);
  }
  if (counts.size === 1) {
    return { ...base, status: "green", message: `Every document says "${named[0].name!.trim()}".`, fix: null };
  }
  const main = [...counts.entries()].sort((a, b) => b[1].n - a[1].n)[0];
  const odd = named.filter((d) => normName(d.name!) !== main[0]);
  const onlyOrder = odd.every((d) => sortedWords(d.name!) === sortedWords(main[1].text));
  const list = odd.map((d) => `the ${label(d)} says "${d.name!.trim()}"`).join(", and ");
  if (onlyOrder) {
    return {
      ...base,
      status: "yellow",
      message: `Most documents say "${main[1].text}", but ${list}. Same words, different order.`,
      fix: "Usually fine, but check the notice. Some offices want the name in exactly the same order.",
    };
  }
  return {
    ...base,
    status: "red",
    message: `Most documents say "${main[1].text}", but ${list}.`,
    fix: `Ask the office that issued ${odd.length > 1 ? "those documents" : "the " + label(odd[0])} to print the full name "${main[1].text}", or ask the scheme office whether a name declaration is accepted.`,
  };
}

// 2. Date of birth matches
function dobCheck(docs: StudentDoc[]): CheckResult {
  const base = { id: "dob", check: "dob" as const, title: "Date of birth matches", quote: null, page: null, verified: null };
  const withDob = docs.filter((d) => d.date_of_birth);
  if (withDob.length < 2) {
    return { ...base, status: "green", message: withDob.length === 1 ? "Only one document shows a date of birth, so there is nothing to compare." : "No document shows a date of birth.", fix: null };
  }
  const first = withDob[0].date_of_birth!;
  const odd = withDob.filter((d) => d.date_of_birth !== first);
  if (odd.length === 0) {
    return { ...base, status: "green", message: `Same on every document: ${fmtDate(first)}.`, fix: null };
  }
  const list = withDob.map((d) => `${label(d)}: ${fmtDate(d.date_of_birth)}`).join("; ");
  return { ...base, status: "red", message: `The dates of birth don't match. ${list}.`, fix: "Find which one is wrong and ask the office that issued it to correct it." };
}

// 3. Certificate dates (issued on or after / still valid on)
function dateChecks(rules: Rule[], docs: StudentDoc[]): CheckResult[] {
  return rules
    .filter((r) => r.type === "date")
    .map((r) => {
      const base = { id: `date-${r.id}`, check: "date" as const, title: r.rule, ...quoteOf(r) };
      if (!r.document || (!r.issued_on_or_after && !r.valid_on)) {
        return { ...base, status: "grey" as const, message: "I couldn't turn this rule into a date to compare.", fix: "Check this one yourself against the quoted line." };
      }
      const matches = docs.filter((d) => sameDoc(d, r.document!));
      if (matches.length === 0) {
        return { ...base, status: "grey" as const, message: `No ${r.document} uploaded yet, so I couldn't check its date.`, fix: `Upload your ${r.document}.` };
      }
      const d = matches[0];
      if (r.issued_on_or_after) {
        if (!d.issue_date) {
          return { ...base, status: "yellow" as const, message: `I couldn't find the issue date on your ${r.document}.`, fix: "Type the issue date in the document details, or scan it again." };
        }
        if (d.issue_date < r.issued_on_or_after) {
          return { ...base, status: "red" as const, message: `Your ${r.document} is dated ${fmtDate(d.issue_date)}. The notice needs ${fmtDate(r.issued_on_or_after)} or later.`, fix: `Get a new ${r.document} issued on or after ${fmtDate(r.issued_on_or_after)}.` };
        }
      }
      if (r.valid_on) {
        if (!d.expiry_date) {
          return { ...base, status: "yellow" as const, message: `I couldn't find an expiry date on your ${r.document}.`, fix: `Check that it is still valid on ${fmtDate(r.valid_on)}.` };
        }
        if (d.expiry_date < r.valid_on) {
          return { ...base, status: "red" as const, message: `Your ${r.document} expires on ${fmtDate(d.expiry_date)}, before ${fmtDate(r.valid_on)}.`, fix: `Renew your ${r.document}.` };
        }
      }
      return { ...base, status: "green" as const, message: `Your ${r.document} is dated ${fmtDate(d.issue_date)}. That meets the rule.`, fix: null };
    });
}

// 4. Missing files
function missingChecks(rules: Rule[], docs: StudentDoc[]): CheckResult[] {
  const needed = requiredDocNames(rules.filter((r) => r.type === "required_document" || r.type === "date"));
  return needed.map((name) => {
    const rule = rules.find((r) => r.type === "required_document" && r.document && r.document.trim().toLowerCase() === name.toLowerCase())
      ?? rules.find((r) => r.document && r.document.trim().toLowerCase() === name.toLowerCase());
    const found = docs.some((d) => sameDoc(d, name));
    return {
      id: `missing-${name}`,
      check: "missing" as const,
      title: `${name} uploaded`,
      status: found ? ("green" as const) : ("red" as const),
      message: found ? `Found your ${name}.` : `The notice asks for a ${name}, but none was uploaded.`,
      fix: found ? null : `Get your ${name} and upload it. If you uploaded it already, set "This file is" to ${name} in the document details.`,
      ...quoteOf(rule),
    };
  });
}

// 5. Readable scans
function readableChecks(docs: StudentDoc[]): CheckResult[] {
  const bad = docs.filter((d) => d.readability !== "clear");
  if (bad.length === 0) {
    return [{ id: "readable", check: "readable", title: "Scans are readable", status: docs.length ? "green" : "grey", message: docs.length ? "Every file is clear enough to read." : "No files uploaded.", fix: null, quote: null, page: null, verified: null }];
  }
  return bad.map((d) => ({
    id: `readable-${d.id}`,
    check: "readable" as const,
    title: `${label(d)} is readable`,
    status: d.readability === "unreadable" ? ("red" as const) : ("yellow" as const),
    message: d.readability === "unreadable" ? `Your ${label(d)} can't be read.` : `Part of your ${label(d)} is hard to read${d.readability_note ? `: ${d.readability_note}` : "."}`,
    fix: "Scan it again in good light, flat, with nothing covering the text.",
    quote: null,
    page: null,
    verified: null,
  }));
}

// Rules no code can check: shown honestly as "check yourself".
function otherRules(rules: Rule[]): CheckResult[] {
  return rules
    .filter((r) => r.type === "other")
    .map((r) => ({ id: `other-${r.id}`, check: "other" as const, title: r.rule, status: "grey" as const, message: "RejectProof doesn't check this rule. Check it yourself.", fix: null, ...quoteOf(r) }));
}

const ORDER = { red: 0, yellow: 1, green: 2, grey: 3 } as const;

export function runChecks(rules: Rule[], docs: StudentDoc[]): CheckResult[] {
  const all = [nameCheck(rules, docs), dobCheck(docs), ...dateChecks(rules, docs), ...missingChecks(rules, docs), ...readableChecks(docs), ...otherRules(rules)];
  return all.sort((a, b) => ORDER[a.status] - ORDER[b.status]);
}

/** 0-100. Greens count fully, yellows half, reds zero. "Check yourself" items are left out. */
export function readinessScore(results: CheckResult[]): number {
  const scored = results.filter((r) => r.status !== "grey");
  if (scored.length === 0) return 0;
  const pts = scored.reduce((s, r) => s + (r.status === "green" ? 1 : r.status === "yellow" ? 0.5 : 0), 0);
  return Math.round((100 * pts) / scored.length);
}

/** Whole days from today (local time) to an ISO date. Negative if it has passed. */
export function daysUntil(iso: string | null, today = new Date()): number | null {
  if (!iso) return null;
  const end = new Date(iso + "T23:59:59");
  if (Number.isNaN(end.getTime())) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000);
}
