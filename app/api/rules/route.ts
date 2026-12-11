// POST a notice (PDF or photo) -> list of rules, each with its quoted line.
import { askJson, errorResponse, fileToBlock, UserError } from "@/lib/claude";
import { pdfPages, quoteFound } from "@/lib/pdftext";
import { NoticeSchema } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

const INSTRUCTION = `Read this notice. List every rule an applicant must meet to apply.
For each rule give: the rule in simple words, its type, the exact quoted line and the page number.
Types: "name" (rules about the applicant's name matching), "date" (a document must be issued after, or valid until, a date),
"required_document" (a document that must be submitted), "other" (anything else, e.g. income limit, course, marks, age).
For every document the applicant must submit, add a separate "required_document" rule with "document" set to its short name.
For "date" rules also fill "document" and the date fields as YYYY-MM-DD.
Copy each quote exactly, word for word, from the notice. Do not add rules that are not written in the notice. Do not guess.`;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new UserError("No notice file was uploaded.");

    const block = await fileToBlock(file);
    const [notice, pages] = await Promise.all([
      askJson(NoticeSchema, [block], INSTRUCTION),
      file.type === "application/pdf" ? pdfPages(new Uint8Array(await file.arrayBuffer())) : Promise.resolve(null),
    ]);

    const rules = notice.rules.map((r, i) => ({
      ...r,
      id: `r${i + 1}`,
      // Quote check catches invented rules. null means we couldn't check (photo or scanned PDF).
      verified: pages ? quoteFound(r.quote, pages) : null,
    }));

    return Response.json({
      title: notice.notice_title,
      issuer: notice.issuer,
      lastDate: notice.last_date,
      canVerify: pages !== null,
      rules,
    });
  } catch (err) {
    return errorResponse(err);
  }
}
