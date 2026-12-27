// 📣 Lector de noticias de NBA: el canal público de Telegram nba_injurynews (su página web abierta, sin cuenta) y las cuentas públicas de Bluesky.
// Del texto solo se usa lo que devuelve el lector (nombre, estado, zona): nada de lo que escriban pasa tal cual a un aviso.
const lim = s => s.replace(/<br\s*\/?>/g, "\n").replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(+n, 0x10ffff))).replace(/&quot;/g, '"').replace(/&amp;/g, "&");
let malT = 0, desT = 0;
export async function leerTelegram(lee, falla = () => { }) {
  if (Date.now() < desT) return [];
  try { const r = await fetch("https://t.me/s/nba_injurynews", { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(8000) }); if (!r.ok) throw new Error(r.status); malT = 0;
    return (await r.text()).split('class="tgme_widget_message_wrap').slice(1).map(b => { const v = lee(lim((b.match(/tgme_widget_message_text[^>]*>([\s\S]*?)<\/div>/) || [])[1] || "")), ts = +new Date((b.match(/<time datetime="([^"]+)"/) || [])[1]); return v && ts ? { ...v, x: String(v.x || "").slice(0, 90), ts } : null; }).filter(Boolean);
  } catch (e) { falla(e); if (++malT >= 3) desT = Date.now() + 5 * 60e3; return []; } // si no quiere contestar, se lo deja tranquilo 5 minutos
}
export async function leerBluesky(c, lee, n = 40, falla = () => { }) {
  try { const r = await fetch("https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed?limit=" + n + "&actor=" + c + ".bsky.social", { signal: AbortSignal.timeout(8000), headers: { "cache-control": "no-cache" } }); if (!r.ok) throw new Error(r.status);
    return ((await r.json()).feed || []).map(x => { const v = !x.reason && lee(x.post.record.text); return v && { ...v, ts: +new Date(x.post.record.createdAt) }; }).filter(Boolean); } catch (e) { falla(e); return []; }
}
