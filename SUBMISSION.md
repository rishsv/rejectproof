# Submission text

**Name:** RejectProof

**One line:** Upload the official notice and your documents. Know what could get you rejected before you apply.

**Description (short):**
Students lose scholarships, internships and exam seats over small mistakes: a name spelled differently on one document, an old income certificate, a missing college certificate. RejectProof lets a student upload any official notice along with their documents. Claude reads the rules from that notice and the details from each document, and plain code checks them against each other: same name, same date of birth, certificate dates, missing files and unreadable scans. The student gets a red, yellow or green fix list. Every warning shows the exact line of the notice behind it, and for text PDFs the app confirms that line really exists, so Claude can't invent a rule. The student can correct anything Claude misread, upload a fixed file and watch the problem turn green as a readiness score climbs. The fix list is available in Hindi, Tamil, Telugu and eight more Indian languages, and a countdown shows the days left to apply. Anyone can try it in one click with a made-up sample student. Files are not stored.

**How it uses Claude:**
Claude (via the Claude API, with structured outputs) does the hard reading: rules out of any notice format, names and dates out of PDFs and phone photos, and the fix list in the student's language. The verdicts are plain code, so they're predictable, and every rule is backed by a quoted line the app verifies against the notice text.

**Built with:** Next.js, TypeScript, Claude API (`@anthropic-ai/sdk`), unpdf, Vercel.

**Links:** live demo: <your Vercel link> · code: <your GitHub link> · video: <your video link>
