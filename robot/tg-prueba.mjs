// Manda un mensaje de prueba al grupo de Telegram configurado (TG_TOKEN, TG_CHAT y opcional TG_TEMA)
const T = (process.env.TG_TOKEN || "").trim(), C = (process.env.TG_CHAT || "").trim(), TEMA = (process.env.TG_TEMA || "").trim();
if (!T || !C) { console.log("Faltan secretos:", !T ? "TG_TOKEN" : "", !C ? "TG_CHAT" : ""); process.exit(1); }
const body = { chat_id: C, text: "✅ Prueba de Props Fútbol: acá van a llegar los avisos del campeo de cuotas (remates y remates al arco)." };
if (/^\d+$/.test(TEMA) && TEMA !== "1") body.message_thread_id = +TEMA;
const r = await fetch(`https://api.telegram.org/bot${T}/sendMessage`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const j = await r.json();
if (j.ok) console.log("OK: mensaje enviado al chat", j.result.chat.title || C, TEMA ? "tema " + TEMA : "(General)");
else { console.log("ERROR de Telegram:", j.error_code, j.description); process.exit(1); }
