# ludoprops-robot

Robot personal que lee LudoProps y arma la web de props NBA.

- **Robot líneas** (`.github/workflows/lineas.yml`): a las 10, 12, 14, 16, 18, 20 y 22 hs (Argentina) lee todas las líneas del día y las fichas de los mejores 40 candidatos.
- **Robot avisos y en vivo** (`.github/workflows/tick.yml`): cada 10 minutos manda avisos (resumen del día, 30 min antes de cada partido, lesiones nuevas, jugables cumplidas) y, si hay partidos en juego, lee el box score.
- **Web** (`docs/`): se publica con GitHub Pages y lee los datos sola.
- **Robot fútbol** (`.github/workflows/futbol.yml`): a las 8:40, 11:40, 13:40, 15:40, 17:40 y 20:40 (Argentina) lee la API de LudoProps Fútbol (series con Suplente+, volúmenes de equipo, árbitro y cuotas bet365/Betano) y guarda `futbol.json` en el mismo gist. Si LudoProps bloquea los pedidos directos, lo reintenta con un navegador.
- **Robot alineaciones de fútbol** (`.github/workflows/futbol-xi.yml`): cada 10 minutos revisa los partidos que empiezan en los próximos 100 minutos. Cuando el XI pasa a confirmado lo guarda en `xi.json` y avisa al iPhone qué jugadores con edge quedaron en el banco o pasaron a titular.
- **Web fútbol** (`docs/futbol/`): sigue `docs/futbol/CRITERIOS.md`. Cada pata se mide contra su cuota de bet365 (edge = acierto de los últimos 40 con Suplente+ − 1/cuota), con últimos 10/20/40/total, sede, cruce, escalera de líneas, modo ticket (3 patas, cuota 8-30), lectura del partido, arqueros, calculadora de cashout en vivo y registro de apuestas.

Los datos se guardan en un gist secreto (no en este repositorio).

## Secretos (Settings → Secrets and variables → Actions)

| Nombre | Qué es |
|---|---|
| `GIST_TOKEN` | Token clásico de GitHub con permiso `gist` |
| `VAPID_PRIVATE` | Clave privada de los avisos |
| `PUSH_SUB` | Suscripción de tu iPhone (la da la web al tocar "Activar avisos") |
