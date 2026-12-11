// Server-only helpers for calling Claude. The API key never reaches the browser.
import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

export const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
export const MAX_FILE_BYTES = 4 * 1024 * 1024; // Vercel limits request bodies to about 4.5 MB

const client = new Anthropic(); // reads ANTHROPIC_API_KEY from the environment

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
type ImageType = (typeof IMAGE_TYPES)[number];

export class UserError extends Error {}
class MissingKeyError extends Error {}

/** Turn an uploaded file into a Claude content block (PDF document or image). */
export async function fileToBlock(file: File) {
  if (file.size > MAX_FILE_BYTES) throw new UserError("That file is over 4 MB. Please upload a smaller scan.");
  const data = Buffer.from(await file.arrayBuffer()).toString("base64");
  if (file.type === "application/pdf") {
    return { type: "document" as const, source: { type: "base64" as const, media_type: "application/pdf" as const, data } };
  }
  if ((IMAGE_TYPES as readonly string[]).includes(file.type)) {
    return { type: "image" as const, source: { type: "base64" as const, media_type: file.type as ImageType, data } };
  }
  throw new UserError("Please upload a PDF, JPG, PNG or WEBP file.");
}

type Block = Awaited<ReturnType<typeof fileToBlock>> | { type: "text"; text: string };

/**
 * Ask Claude about one file and get back JSON that matches `schema`.
 * Uses server-side refusal fallbacks; if the API rejects that option, retries without it.
 */
export async function askJson<S extends z.ZodType>(
  schema: S,
  blocks: Block[],
  instruction: string,
  effort: "low" | "medium" | "high" = "medium",
): Promise<z.infer<S>> {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_AUTH_TOKEN) throw new MissingKeyError();
  const base = {
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort, format: betaZodOutputFormat(schema) },
    messages: [{ role: "user" as const, content: [...blocks, { type: "text" as const, text: instruction }] }],
  };

  let res;
  try {
    res = await client.beta.messages.parse({ ...base, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" });
  } catch (err) {
    if (err instanceof Anthropic.BadRequestError && /fallback/i.test(err.message)) {
      res = await client.beta.messages.parse(base);
    } else {
      throw err;
    }
  }

  if (res.stop_reason === "refusal") throw new UserError("Claude couldn't read this file. Try a different scan.");
  if (res.stop_reason === "max_tokens") throw new UserError("This file was too long to read in one go. Try fewer pages.");
  if (!res.parsed_output) throw new UserError("Claude's answer couldn't be read. Please try again.");
  return res.parsed_output as z.infer<S>;
}

/** Friendly error for the browser. Hides details that only matter to the developer. */
export function errorResponse(err: unknown) {
  console.error(err);
  let message = "Something went wrong. Please try again.";
  let status = 500;
  if (err instanceof UserError) {
    message = err.message;
    status = 400;
  } else if (err instanceof MissingKeyError || err instanceof Anthropic.AuthenticationError) {
    message = "The Claude API key is missing or wrong. Check ANTHROPIC_API_KEY in .env.local (or in Vercel settings).";
  } else if (err instanceof Anthropic.RateLimitError) {
    message = "Too many requests right now. Wait a minute and try again.";
    status = 429;
  } else if (err instanceof Anthropic.BadRequestError) {
    message = `Claude rejected the request: ${err.message}`;
    status = 400;
  } else if (err instanceof Anthropic.APIError) {
    message = `Claude API error (${err.status ?? "network"}). Please try again.`;
    status = 502;
  }
  return Response.json({ error: message }, { status });
}
