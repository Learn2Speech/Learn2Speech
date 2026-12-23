// Server only: the two Claude calls Q&A makes (bodies in lib/qa/prompts.ts). Plain fetch, like
// lib/feedback/anthropic.ts, so the key never leaves the server. Failures log the reason (never the content, which
// can quote the student) and throw a friendly message.
import { UserFacingError } from "@/lib/user-error";

const URL = "https://api.anthropic.com/v1/messages";

function headers(): Record<string, string> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) {
    console.error("ANTHROPIC_API_KEY is missing. Add it to .env.local");
    throw new UserFacingError("Q&A isn't available right now. Please try again later.");
  }
  return { "x-api-key": key, "content-type": "application/json", "anthropic-version": "2023-06-01" };
}

function checkStop(stop: string | null | undefined) {
  if (stop === "end_turn") return;
  console.error(`Q&A Claude call stopped early: ${stop ?? "no stop reason"}`);
  if (stop === "refusal") throw new UserFacingError("The coach couldn't respond to that one. Try answering again, or skip to the next question.");
  throw new UserFacingError("The coach's reply came back incomplete. Please try again.");
}

// Not streamed: the questions are only useful once they're all there.
export async function callClaude(body: object, signal?: AbortSignal): Promise<string> {
  let response: Response;
  try {
    response = await fetch(URL, { method: "POST", headers: headers(), body: JSON.stringify(body), signal });
  } catch (err) {
    console.error("Q&A Claude call got no answer:", err instanceof Error ? err.name : err);
    throw new UserFacingError("The coach took too long. Please try again.");
  }
  if (!response.ok) {
    console.error(`Q&A Claude call failed: ${response.status} ${(await response.text()).slice(0, 300)}`);
    throw new UserFacingError("The coach isn't available right now. Please try again.");
  }
  const data = await response.json() as { content?: { type: string; text?: string }[]; stop_reason?: string };
  checkStop(data.stop_reason);
  const text = data.content?.findLast((b) => b.type === "text")?.text;
  if (!text) throw new UserFacingError("The coach's reply came back empty. Please try again.");
  return text;
}

// Streamed: onText gets each piece as it arrives, so the browser can show (and speak) the reaction early.
// Returns the whole text once Claude is done. firstMs: how long the first piece took (for the timing log).
export async function streamClaude(body: object, onText: (piece: string) => void, signal?: AbortSignal): Promise<{ text: string; firstMs: number | null }> {
  const started = Date.now();
  let response: Response;
  try {
    response = await fetch(URL, { method: "POST", headers: headers(), body: JSON.stringify(body), signal });
  } catch (err) {
    console.error("Q&A Claude stream got no answer:", err instanceof Error ? err.name : err);
    throw new UserFacingError("The coach took too long. Please try again.");
  }
  if (!response.ok || !response.body) {
    console.error(`Q&A Claude stream failed: ${response.status} ${(await response.text()).slice(0, 300)}`);
    throw new UserFacingError("The coach isn't available right now. Please try again.");
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "", text = "", stop: string | null = null, firstMs: number | null = null;
  // Server-sent events: blocks separated by a blank line, each with a "data: {...}" line
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    let end: number;
    while ((end = buffer.indexOf("\n\n")) !== -1) {
      const block = buffer.slice(0, end);
      buffer = buffer.slice(end + 2);
      const line = block.split("\n").find((l) => l.startsWith("data:"));
      if (!line) continue;
      let event: { type?: string; delta?: { type?: string; text?: string; stop_reason?: string }; error?: { type?: string } };
      try { event = JSON.parse(line.slice(5)); } catch { continue; }
      if (event.type === "content_block_delta" && event.delta?.type === "text_delta" && event.delta.text) {
        firstMs ??= Date.now() - started;
        text += event.delta.text;
        onText(event.delta.text);
      } else if (event.type === "message_delta" && event.delta?.stop_reason) {
        stop = event.delta.stop_reason;
      } else if (event.type === "error") {
        console.error(`Q&A Claude stream error: ${event.error?.type ?? "unknown"}`);
        throw new UserFacingError("The coach was interrupted. Please try again.");
      }
    }
  }
  checkStop(stop);
  return { text, firstMs };
}
