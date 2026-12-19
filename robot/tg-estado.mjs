// Diagnóstico del bot (solo lectura): estado del webhook de Telegram
const T = (process.env.TG_TOKEN || "").trim();
const j = await (await fetch(`https://api.telegram.org/bot${T}/getWebhookInfo`)).json();
const r = j.result || {};
console.log("url:", (r.url || "").replace(/^https:\/\/([^.]+)\..*$/, "https://$1…"), "| pendientes:", r.pending_update_count, "| último error:", r.last_error_message || "ninguno", r.last_error_date ? new Date(r.last_error_date * 1000).toISOString() : "", "| updates:", JSON.stringify(r.allowed_updates));
