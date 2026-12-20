// Sonda Meta/Instagram: valida el token, saca la página y la cuenta IG, y prueba business_discovery.
// Nunca imprime tokens ni claves.
const G = "https://graph.facebook.com/v21.0";
const { META_TOKEN: TOK0, META_APP_ID: APP, META_APP_SECRET: SEC, CLUB = "officialbhafc" } = process.env;

async function get(url) {
  const r = await fetch(url);
  const j = await r.json().catch(() => ({}));
  if (j.error) throw new Error(`${j.error.type || ""} ${j.error.code || ""}: ${j.error.message}`);
  return j;
}
const corto = (t) => (t ? `${t.slice(0, 4)}…(${t.length})` : "—");

let tok = (TOK0 || "").trim();
console.log("META_TOKEN:", corto(tok), "| APP_ID:", APP ? "sí" : "no", "| APP_SECRET:", SEC ? "sí" : "no");
if (!tok) { console.log("Falta META_TOKEN"); process.exit(1); }

// 1) Info del token (con app token si hay secreto)
if (APP && SEC) {
  try {
    const d = await get(`${G}/debug_token?input_token=${tok}&access_token=${APP}|${SEC}`);
    const x = d.data || {};
    console.log("Token válido:", x.is_valid, "| app:", x.app_id, "| vence:", x.expires_at ? new Date(x.expires_at * 1000).toISOString() : "nunca", "| permisos:", (x.scopes || []).join(","));
  } catch (e) { console.log("debug_token falló:", e.message); }
  // 2) Alargar a 60 días
  try {
    const x = await get(`${G}/oauth/access_token?grant_type=fb_exchange_token&client_id=${APP}&client_secret=${SEC}&fb_exchange_token=${tok}`);
    if (x.access_token) { tok = x.access_token; console.log("Token alargado OK, dura (s):", x.expires_in ?? "?"); }
  } catch (e) { console.log("No se pudo alargar:", e.message); }
}

// 3) Páginas y cuenta IG
const me = await get(`${G}/me?fields=id,name&access_token=${tok}`);
console.log("Usuario:", me.name);
const acc = await get(`${G}/me/accounts?fields=id,name,access_token,instagram_business_account{id,username}&access_token=${tok}`);
const pags = acc.data || [];
console.log("Páginas:", pags.map((p) => `${p.name} (ig: ${p.instagram_business_account?.username || "—"})`).join(" | ") || "ninguna");
const pag = pags.find((p) => p.instagram_business_account) || pags[0];
if (!pag?.instagram_business_account) { console.log("Ninguna página tiene Instagram profesional vinculado"); process.exit(1); }
const igId = pag.instagram_business_account.id;
console.log("IG id:", igId, "| token de página:", corto(pag.access_token));

// ¿El token de página vence?
if (APP && SEC) {
  try {
    const d = await get(`${G}/debug_token?input_token=${pag.access_token}&access_token=${APP}|${SEC}`);
    console.log("Token de página vence:", d.data?.expires_at ? new Date(d.data.expires_at * 1000).toISOString() : "nunca");
  } catch (e) { console.log("debug página:", e.message); }
}

// 4) Business discovery de un club
for (const club of CLUB.split(",").map((s) => s.trim()).filter(Boolean)) {
  try {
    const f = `business_discovery.username(${club}){username,followers_count,media.limit(6){media_type,timestamp,caption,media_url,permalink,children{media_url}}}`;
    let b;
    try { b = await get(`${G}/${igId}?fields=${encodeURIComponent(f)}&access_token=${tok}`); console.log(`(@${club} con token de usuario)`); }
    catch (e1) { console.log(`usuario: ${e1.message}`); b = await get(`${G}/${igId}?fields=${encodeURIComponent(f)}&access_token=${pag.access_token}`); console.log(`(@${club} con token de página)`); }
    const bd = b.business_discovery;
    console.log(`\n@${bd.username} · ${bd.followers_count} seguidores`);
    for (const m of bd.media?.data || []) {
      console.log(` - ${m.timestamp} ${m.media_type} ${m.permalink}\n   ${(m.caption || "").replace(/\s+/g, " ").slice(0, 110)}\n   img: ${m.media_url ? "sí" : "no"} hijos: ${m.children?.data?.length || 0}`);
    }
  } catch (e) { console.log(`@${club}: error ${e.message}`); }
}
