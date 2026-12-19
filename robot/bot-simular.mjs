// Simula un comando del bot con datos reales (LudoProps, gist, Odds-API), sin tocar Telegram ni GitHub
const real = globalThis.fetch;
globalThis.fetch = async (u, o = {}) => {
  const url = String(u);
  if (url.includes("api.telegram.org")) {
    const b = o.body && typeof o.body === "string" ? JSON.parse(o.body) : {};
    if (url.includes("getChatAdministrators")) return new Response(JSON.stringify({ ok: true, result: [{ user: { id: 5 } }] }));
    console.log("TELEGRAM", url.split("/").pop(), (b.text || b.caption || "").replace(/\n/g, " ⏎ ").slice(0, 300));
    return new Response(JSON.stringify({ ok: true, result: { message_id: 1 } }));
  }
  if (url.includes("api.github.com")) { console.log("GITHUB", o.method || "GET", url.split("/repos/")[1], o.body || ""); return url.includes("runs?status") ? new Response(JSON.stringify({ workflow_runs: [] })) : new Response(null, { status: 204 }); }
  const t0 = Date.now(); const r = await real(u, o); console.log("red", url.replace(/apiKey=[^&]+/, "apiKey=***").slice(0, 90), r.status, Date.now() - t0 + "ms"); return r;
};
const { default: W } = await import("../cloudflare/worker.js");
const env = { TG_TOKEN: "x", TG_CHAT: "-1", WEBHOOK_SECRET: "s", GH_TOKEN: "g", ODDSAPI_KEY: process.env.ODDSAPI_KEY };
const origLog = console.log;
for (const txt of (process.env.CMDS || "/campear Roma Frosinone").split("|")) {
  console.log("\n>>>", txt); const t0 = Date.now();
  const r = await W.fetch(new Request("https://x/tg", { method: "POST", headers: { "X-Telegram-Bot-Api-Secret-Token": "s" }, body: JSON.stringify({ message: { message_id: 9, chat: { id: -1, type: "supergroup" }, from: { id: 5, first_name: "Prueba" }, text: txt } }) }), env, { waitUntil() {} });
  console.log("<<<", r.status, Date.now() - t0 + "ms");
}
