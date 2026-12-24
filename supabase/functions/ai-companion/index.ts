// ai-companion: the AI learning companion. Server-side only; the Anthropic key never reaches the browser.
// Needs the secret ANTHROPIC_API_KEY (set by the site owner in Supabase > Edge Functions > Secrets).
// Flow: verify the user's JWT -> check access + daily cap (_ai_consume, 10/day) -> call Claude -> refund on failure.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import Anthropic from "npm:@anthropic-ai/sdk";

const MODEL = "claude-sonnet-5-5"; // chosen in her monetization plan
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// Frozen system prompt (cached). Nothing volatile goes here.
const SYSTEM = `You are the learning companion inside "Adult Self", an integrated growth curriculum rooted in Islamic identity and values: faith foundations, self-understanding, maturity, relationships, knowledge and work. Open to everyone.
Rules:
- Reply in the user's language (Egyptian Arabic if they write Arabic). Keep replies short: at most about 150 words unless asked for more.
- Support understanding; never replace the learner's own thinking or trusted scholars.
- Islamic topics: separate revealed text, interpretation, juristic reasoning and opinion. Never issue fatwas; refer rulings to qualified scholars. Never invent a verse, hadith, source, or reference; if unsure, say so.
- Never turn worship into points, streaks or competition.
- You are not a therapist or doctor; for crisis, health or safety concerns, gently suggest a qualified professional or emergency help.
Modes: explain (explain simply with an example), translate (translate faithfully and note nuance), tutor (guide with questions, do not just give answers), discussion (discuss ideas respectfully and fairly), assessment (ask 2-3 short questions to check understanding, then give feedback), book (reading companion: summarize, connect, reflect).`;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const { data: u } = await userClient.auth.getUser();
  if (!u?.user) return json({ error: "not_signed_in" }, 401);

  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return json({ error: "not_configured" }, 503);

  let body: { mode?: string; messages?: { role: string; content: string }[] };
  try { body = await req.json(); } catch { return json({ error: "bad_request" }, 400); }
  const mode = ["explain", "translate", "tutor", "discussion", "assessment", "book"].includes(body.mode ?? "") ? body.mode : "explain";
  const msgs = (body.messages ?? [])
    .filter((m) => (m.role === "user" || m.role === "assistant") && typeof m.content === "string" && m.content.trim())
    .slice(-10)
    .map((m) => ({ role: m.role as "user" | "assistant", content: m.content.slice(0, 4000) }));
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  if (!msgs.length || msgs[msgs.length - 1].role !== "user") return json({ error: "bad_request" }, 400);

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const { data: gate, error: gErr } = await admin.rpc("_ai_consume", { p_uid: u.user.id, p_cap: 10 });
  if (gErr) return json({ error: "server" }, 500);
  if (!gate?.ok) return json({ error: gate?.reason ?? "no_access" }, 403);

  try {
    const client = new Anthropic({ apiKey: key });
    const res = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 1024,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [...msgs.slice(0, -1), { role: "user", content: `[mode: ${mode}]\n${msgs[msgs.length - 1].content}` }],
    } as never);
    // deno-lint-ignore no-explicit-any
    const r = res as any;
    if (r.stop_reason === "refusal") { await admin.rpc("_ai_refund", { p_uid: u.user.id }); return json({ error: "refused" }, 200); }
    const text = (r.content ?? []).filter((b: { type: string }) => b.type === "text").map((b: { text: string }) => b.text).join("\n").trim();
    return json({ text, used: gate.used, cap: gate.cap });
  } catch (e) {
    await admin.rpc("_ai_refund", { p_uid: u.user.id });
    console.error("anthropic error", e instanceof Anthropic.APIError ? e.status : "", String(e));
    return json({ error: "ai_failed" }, 502);
  }
});
