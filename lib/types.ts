// Shared types and Zod schemas used by the server (Claude output) and the browser (checks).
import { z } from "zod";

export const RuleTypeSchema = z.enum(["name", "date", "required_document", "other"]);

// What Claude returns when it reads a notice.
export const NoticeSchema = z.object({
  notice_title: z.string().describe("Title of the scheme, exam or programme the notice is about"),
  issuer: z.string().nullable().describe("Who published the notice, as written. null if not written"),
  last_date: z
    .string()
    .nullable()
    .describe("Last date to apply as YYYY-MM-DD, only if the notice states it. Otherwise null"),
  rules: z.array(
    z.object({
      rule: z.string().describe("The rule in simple words a student understands"),
      type: RuleTypeSchema,
      quote: z.string().describe("The exact line from the notice, copied word for word"),
      page: z.number().int().nullable().describe("Page number where the quote appears, or null"),
      document: z
        .string()
        .nullable()
        .describe(
          "For required_document and date rules: the short name of the document the rule is about, e.g. 'Income certificate'. Otherwise null",
        ),
      issued_on_or_after: z
        .string()
        .nullable()
        .describe("For date rules: the earliest allowed issue date as YYYY-MM-DD. Otherwise null"),
      valid_on: z
        .string()
        .nullable()
        .describe(
          "For date rules about expiry: the date by which the document must still be valid, as YYYY-MM-DD. Otherwise null",
        ),
    }),
  ),
});
export type Notice = z.infer<typeof NoticeSchema>;

// What Claude returns when it reads one student document.
export const DocSchema = z.object({
  doc_type: z.string().describe("What the document is, e.g. 'Marksheet', 'Income certificate', 'College ID card'"),
  name: z.string().nullable().describe("Name of the student / applicant exactly as written. Not a parent's name"),
  date_of_birth: z.string().nullable().describe("Date of birth as YYYY-MM-DD, exactly as written. null if not on it"),
  issue_date: z.string().nullable().describe("Date the document was issued as YYYY-MM-DD. null if not on it"),
  expiry_date: z.string().nullable().describe("Expiry / valid-until date as YYYY-MM-DD. null if not on it"),
  readability: z
    .enum(["clear", "partly_unclear", "unreadable"])
    .describe("How readable the scan or photo is"),
  readability_note: z.string().nullable().describe("If not clear: which part is hard to read. Otherwise null"),
});
export type DocFields = z.infer<typeof DocSchema>;

// Rule as kept in the browser (Claude output + our own fields).
export type Rule = Notice["rules"][number] & {
  id: string;
  // true = quote found in the notice text, false = not found, null = could not check (photo / scanned PDF)
  verified: boolean | null;
};

export type StudentDoc = DocFields & {
  id: string;
  fileName: string;
  // Which required document (from the rules) this file is. Chosen automatically, editable by the student.
  matchedAs: string | null;
  // Browser-only preview URL for images (never sent anywhere).
  preview?: string | null;
  isPdf?: boolean;
};

export type Status = "red" | "yellow" | "green" | "grey";

export type CheckResult = {
  id: string;
  check: "name" | "dob" | "date" | "missing" | "readable" | "other";
  title: string;
  status: Status;
  message: string; // what the student sees
  fix: string | null; // how to fix it
  quote: string | null; // the notice line behind it
  page: number | null;
  verified: boolean | null;
};
