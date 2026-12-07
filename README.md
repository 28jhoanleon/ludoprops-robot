# ludoprops-robot

Robot personal que lee LudoProps y arma la web de props NBA.

- **Robot líneas** (`.github/workflows/lineas.yml`): a las 10, 12, 14, 16, 18, 20 y 22 hs (Argentina) lee todas las líneas del día y las fichas de los mejores 40 candidatos.
- **Robot avisos y en vivo** (`.github/workflows/tick.yml`): cada 10 minutos manda avisos (resumen del día, 30 min antes de cada partido, lesiones nuevas, jugables cumplidas) y, si hay partidos en juego, lee el box score.
- **Web** (`docs/`): se publica con GitHub Pages y lee los datos sola.

Los datos se guardan en un gist secreto (no en este repositorio).

## Secretos (Settings → Secrets and variables → Actions)

| Nombre | Qué es |
|---|---|
| `GIST_TOKEN` | Token clásico de GitHub con permiso `gist` |
| `VAPID_PRIVATE` | Clave privada de los avisos |
| `PUSH_SUB` | Suscripción de tu iPhone (la da la web al tocar "Activar avisos") |
