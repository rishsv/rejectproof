# RejectProof

**Upload the official notice and your documents. Know what could get you rejected before you apply.**

Students lose scholarships, internships and exam seats over small mistakes: a name spelled differently on one document, an income certificate that is a few weeks too old, a missing bonafide certificate. RejectProof reads the rules from *any* notice you give it, checks your documents against those rules, and gives you a red / yellow / green fix list. Every warning shows the exact line of the notice behind it, so you can check it yourself.

## How it works

1. **Notice → rules.** Claude reads the notice (PDF or photo) and lists every rule, each with the exact quoted line and page.
2. **Quote check.** For text PDFs, the server confirms each quoted line really appears in the notice. A rule Claude invented gets a "Line not found" warning.
3. **Student corrects the rules.** Edit, delete or add rules before checking.
4. **Documents → details.** Claude reads each document: type, name, date of birth, issue and expiry dates, and whether the scan is readable. The student can correct anything it misread.
5. **Five checks in plain code** (same answer every time, no AI guessing):
   - same name on all documents
   - same date of birth
   - certificate dates (issued on or after / still valid on)
   - missing documents
   - unreadable scans
   Rules no code can check (income limit, course, etc.) are shown as "Check yourself", with their quoted line.
6. **Readiness score.** A 0 to 100 score that climbs as problems are fixed.
7. **Fix and re-check.** Upload the fixed file and the result updates instantly; the changed card flashes.
8. **Fix list in your language.** Hindi, Tamil, Telugu, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Odia or Urdu. The notice lines stay in the original so they can still be checked.
9. **Deadline countdown.** Days left to apply, read from the notice.

Judges and visitors can click **Try the sample case** on the first screen to run the whole flow with the made-up files, no documents of their own needed.

Claude does the reading; plain code does the judging. That split is on purpose: it keeps the verdict predictable and lets the student see and fix what Claude read.

## Run it on your computer

You need **Node.js 20 or newer** and a **Claude API key** (https://console.anthropic.com → API keys; API use is paid, so add a little credit first).

```bash
npm install
cp .env.example .env.local      # then open .env.local and paste your key
npm run dev
```

Open http://localhost:3000.

Optional: in `.env.local`, set `CLAUDE_MODEL=claude-sonnet-5-5` to use a cheaper model. The default is `claude-opus-5-5`.

## Try the demo files

The quickest way: click **Try the sample case** on the home screen, then **Load the sample student's documents**, then use the **Sample case: try a fixed file** buttons on the result screen. The same files are in `sample-files/` (and served from `public/samples/`) if you'd rather drag them in.

Everything in `sample-files/` is made up and marked SAMPLE. No real person, organisation or government ID.

| File | What it is |
|---|---|
| `01_notice_sample_scholarship_2027.pdf` | Notice for the made-up "Sample Scholarship 2027" from "Example Foundation" |
| `02_college_id_card.png` | Student ID: Priya Kumar (correct) |
| `03_marksheet.pdf` | Marksheet: says **"Priya K."** (mistake 1) |
| `04_income_certificate.pdf` | Dated **10 March 2026**, notice needs 1 April 2026 or later (mistake 2) |
| *(no bonafide certificate)* | The notice asks for one (mistake 3) |
| `fixed-files/04_income_certificate_NEW.pdf` | Dated 2 May 2026: upload with "Upload the fixed file" to turn it green |
| `fixed-files/03_marksheet_CORRECTED.pdf` | Full name "Priya Kumar" |
| `fixed-files/05_bonafide_certificate.pdf` | The missing bonafide certificate |

To remake them: `pip install reportlab pillow && python3 scripts/make_samples.py`.

## Tests (no API key needed)

```bash
npm test
```

Runs the five checks on the sample case (expects exactly 3 reds, then all fixed), the document matching, and the quote check against the real sample notice PDF, including a made-up quote that must *not* be found.

## Deploy on Vercel (free plan)

1. Push this folder to a GitHub repo (`.env.local` is in `.gitignore`, so your key stays private).
2. On https://vercel.com, **Add New → Project**, import the repo.
3. Under **Environment Variables**, add `ANTHROPIC_API_KEY` with your key.
4. Click **Deploy**.

## Tech

- Next.js (App Router) + TypeScript. One project for screens and server.
- Icons from the Lucide SVG icon set and the Geist font, both installed as npm packages. No emoji in the interface.
- Claude API via the official `@anthropic-ai/sdk`, called **only on the server** (`app/api/*`). Structured outputs (Zod schemas) so Claude always returns valid JSON. Server-side refusal fallback is turned on.
- `unpdf` reads the PDF text layer for the quote check.
- No database. Files are sent to Claude to be read and are not stored.

```
app/page.tsx            the 4-step screen (notice, rules, documents, result)
app/api/rules/route.ts  notice -> rules with quotes, plus quote verification
app/api/extract/route.ts document -> name, DOB, dates, readability
app/api/translate/route.ts fix list -> Hindi, Tamil and 9 more languages
app/ui.tsx              cards, score ring, uploads, icons
lib/checks.ts           the five checks, readiness score, deadline countdown (plain code, in the browser)
lib/match.ts            matches uploaded files to the documents the notice asks for
lib/pdftext.ts          PDF text + quote verification
lib/claude.ts           Claude API calls (server only)
```

## Privacy and limits

- Files go to Claude (Anthropic's API) to be read. RejectProof saves nothing. The upload screen says so.
- Cover ID numbers like Aadhaar before uploading.
- Green means no problem was found. It does **not** promise the application will be accepted. Every result says to check the official site too.
- Files are limited to 4 MB each (big phone photos are shrunk in the browser first).
- It does not fill in or submit forms, and it does not detect fake documents.

## What's next

- Reminders before the deadline (email or WhatsApp).
- Saved checklists for students who apply to many schemes.
- Testing on many real-world notice formats, with college offices as partners.
