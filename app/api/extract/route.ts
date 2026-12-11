// POST one student document (PDF or photo) -> name, date of birth, dates and readability.
import { askJson, errorResponse, fileToBlock, UserError } from "@/lib/claude";
import { DocSchema } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

const INSTRUCTION = `Read this document. Give its type, the applicant's name, date of birth, issue date and expiry date, exactly as written on it.
The name is the person the document is about (the student), not a parent or an officer who signed it.
Copy the name exactly, including initials and spelling. Write dates as YYYY-MM-DD.
If something is missing or unclear, write null. Do not guess.
Say how readable the document is: "clear", "partly_unclear" (some text is blurry, cut off or covered) or "unreadable".`;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new UserError("No document was uploaded.");
    const fields = await askJson(DocSchema, [await fileToBlock(file)], INSTRUCTION);
    return Response.json(fields);
  } catch (err) {
    return errorResponse(err);
  }
}
