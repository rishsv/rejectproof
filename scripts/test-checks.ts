// Offline test: no API key needed. Simulates what Claude would return for the sample files,
// then runs the real checks and the real quote verification on the sample notice PDF.
// Run: npm test
import { readFileSync } from "node:fs";
import { runChecks } from "../lib/checks";
import { bestMatch, requiredDocNames } from "../lib/match";
import { pdfPages, quoteFound } from "../lib/pdftext";
import type { Rule, StudentDoc } from "../lib/types";

let failed = 0;
function expect(label: string, ok: boolean) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}`);
  if (!ok) failed++;
}

const rules: Rule[] = [
  { id: "r1", rule: "Full-time undergraduate in 2026-27", type: "other", quote: "The applicant must be enrolled in a full-time undergraduate course in the year 2026-27.", page: 1, document: null, issued_on_or_after: null, valid_on: null, verified: null },
  { id: "r2", rule: "Name same on every document", type: "name", quote: "The applicant's name must be exactly the same on every document submitted.", page: 1, document: null, issued_on_or_after: null, valid_on: null, verified: null },
  { id: "r3", rule: "Income certificate dated 1 April 2026 or later", type: "date", quote: "The income certificate must be issued on or after 1 April 2026.", page: 1, document: "Income certificate", issued_on_or_after: "2026-04-01", valid_on: null, verified: null },
  { id: "r4", rule: "Upload college ID card", type: "required_document", quote: "(a) College ID card.", page: 1, document: "College ID card", issued_on_or_after: null, valid_on: null, verified: null },
  { id: "r5", rule: "Upload marksheet", type: "required_document", quote: "(b) Marksheet of the last examination passed.", page: 1, document: "Marksheet", issued_on_or_after: null, valid_on: null, verified: null },
  { id: "r6", rule: "Upload income certificate", type: "required_document", quote: "(c) Income certificate of the family.", page: 1, document: "Income certificate", issued_on_or_after: null, valid_on: null, verified: null },
  { id: "r7", rule: "Upload bonafide certificate", type: "required_document", quote: "(d) Bonafide certificate from the college for the year 2026-27.", page: 1, document: "Bonafide certificate", issued_on_or_after: null, valid_on: null, verified: null },
  { id: "r8", rule: "Made-up rule", type: "other", quote: "Applicants must submit a passport photo signed in blue ink.", page: 1, document: null, issued_on_or_after: null, valid_on: null, verified: null },
];

async function main() {
  // Quote verification on the real sample notice.
  const pages = await pdfPages(new Uint8Array(readFileSync(new URL("../sample-files/01_notice_sample_scholarship_2027.pdf", import.meta.url))));
  expect("sample notice has a text layer", pages !== null);
  if (pages) {
    for (const r of rules.slice(0, 7)) expect(`quote found: ${r.quote.slice(0, 50)}`, quoteFound(r.quote, pages));
    expect("invented quote is NOT found", !quoteFound(rules[7].quote, pages));
  }

  const required = requiredDocNames(rules);
  expect("required docs = 4", required.length === 4);
  const m = (t: string) => bestMatch(t, required);
  expect("match 'Student Identity Card' -> College ID card", m("Student Identity Card") === "College ID card");
  expect("match 'Statement of Marks' -> Marksheet", m("Statement of Marks") === "Marksheet");
  expect("match 'Income Certificate' -> Income certificate", m("Income Certificate") === "Income certificate");
  expect("match 'Bonafide Certificate' -> Bonafide certificate", m("Bonafide Certificate") === "Bonafide certificate");

  const base = { readability: "clear" as const, readability_note: null, expiry_date: null };
  const docs: StudentDoc[] = [
    { ...base, id: "d1", fileName: "02_college_id_card.png", doc_type: "Student Identity Card", name: "Priya Kumar", date_of_birth: "2006-08-14", issue_date: "2024-07-01", expiry_date: "2028-05-31", matchedAs: m("Student Identity Card") },
    { ...base, id: "d2", fileName: "03_marksheet.pdf", doc_type: "Statement of Marks", name: "Priya K.", date_of_birth: "2006-08-14", issue_date: "2024-05-20", matchedAs: m("Statement of Marks") },
    { ...base, id: "d3", fileName: "04_income_certificate.pdf", doc_type: "Income Certificate", name: "Priya Kumar", date_of_birth: "2006-08-14", issue_date: "2026-03-10", matchedAs: m("Income Certificate") },
  ];

  const res = runChecks(rules, docs);
  const status = (id: string) => res.find((r) => r.id === id)?.status;
  console.log("\nResult with the 3 planted mistakes:");
  for (const r of res) console.log(`  [${r.status.toUpperCase()}] ${r.title}: ${r.message}`);
  expect("name check is red", status("name") === "red");
  expect("income certificate date is red", status("date-r3") === "red");
  expect("missing bonafide is red", status("missing-Bonafide certificate") === "red");
  expect("exactly 3 reds", res.filter((r) => r.status === "red").length === 3);
  expect("DOB is green", status("dob") === "green");

  const fixed: StudentDoc[] = [
    docs[0],
    { ...docs[1], name: "Priya Kumar" },
    { ...docs[2], issue_date: "2026-05-02" },
    { ...base, id: "d4", fileName: "05_bonafide_certificate.pdf", doc_type: "Bonafide Certificate", name: "Priya Kumar", date_of_birth: null, issue_date: "2026-07-15", matchedAs: m("Bonafide Certificate") },
  ];
  const res2 = runChecks(rules, fixed);
  expect("after fixes: no reds", res2.every((r) => r.status !== "red"));

  const blurry = runChecks(rules, [...fixed.slice(0, 3), { ...fixed[3], readability: "partly_unclear", readability_note: "bottom corner blurred" }]);
  expect("blurry scan is yellow", blurry.some((r) => r.check === "readable" && r.status === "yellow"));

  console.log(failed ? `\n${failed} test(s) failed` : "\nAll tests passed");
  process.exit(failed ? 1 : 0);
}
main();
