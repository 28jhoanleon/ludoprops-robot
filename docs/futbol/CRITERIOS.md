# CRITERIOS DE LA WEB: MODO TICKET Y ANÁLISIS DE PATAS

## 0. Regla base (cambia todo lo demás)
- Una pata NO se evalúa con un umbral fijo (ej. "66% o más"). Se evalúa contra la cuota de bet365.
- Break-even = 1 / cuota. Edge = hit rate - break-even.
- Cuota 1.20 pide 83%; cuota 2.50 pide 40%; cuota 8.00 pide 12.5%.
- Una pata de 50-65% a cuota 2.0-2.5 puede tener valor. Una de 67% a cuota 1.20 no.
- Siempre usar cuotas de bet365 y hit rates con Suplente+ (es como liquida bet365).

## 1. Clasificación de cada pata
- ✅ Valor: hit rate de los últimos 40 (Suplente+) por encima del break-even.
- ➖ Justa: dentro de ±3 puntos del break-even.
- ❌ Mala: más de 5 puntos por debajo del break-even.
- Mostrar siempre: últimos 10, últimos 20, últimos 40 y total, con y sin Suplente+.

## 2. Alertas por pata
- Racha vs. historial: si los últimos 10 y los últimos 40 se contradicen (ej. 10/10 vs. 55%), marcar "racha reciente, no necesariamente estable".
- Muestra corta: menos de 15 partidos en el club actual -> avisar la cantidad.
- Cambio de club o de posición: mostrar el hit rate en el club actual al lado del histórico.
- De local vs. de visitante: mostrar el hit rate según la sede de este partido.
- Alineación: avisar si no está en el XI previsto. Revisar alineaciones confirmadas antes del partido.
- Cruce con el rival: cuánto concede el rival en esa sede vs. el promedio de la liga (favorece over / favorece under).

## 3. Escalera de líneas
- Para cada jugador, mostrar cuota y edge de cada línea (1+, 2+, 3+, 4+).
- Bajar la línea NO arregla una pata mala: la cuota cae casi en la misma proporción que sube el hit rate.
- Buscar el escalón donde el edge sea mayor, no el más seguro ni el más alto.

## 4. Modo "ticket" (combinadas de alta cuota)
- Objetivo: cuota combinada de 8 a 30, con 3 patas de remates o atajadas del mismo partido.
- Cada pata de 50-65% es válida SOLO si tiene edge sobre su cuota.
- Probabilidad del ticket = producto de los hit rates de cada pata (aproximado, sin ajustar correlación). Comparar con 1 / cuota combinada.
- Comparar la cuota combinada de bet365 con el producto de las cuotas individuales: muestra cuánta correlación está recortando o regalando.
- Una pata mala hunde el ticket entero: sacar la pata más débil siempre mejora la probabilidad.
- Agregar una pata justa no mejora el valor del ticket, solo sube la cuota y baja la probabilidad en la misma proporción.

## 5. Lectura del partido
- Partido de asedio: favorito local contra un equipo que se encierra. Sube remates del favorito y atajadas del arquero rival.
- Partido abierto: los dos equipos patean mucho. Todas las patas de remates suben juntas.
- Favorito que va perdiendo: sube la posesión y los remates (ej. 74% de posesión y 24 remates).
- Equipo con 10 hombres: el rival domina y patea más.
- bet365 descuenta solo una parte de esta correlación en Crear Apuesta.

## 6. Arqueros
- Línea alta en equipos que van a sufrir (ej. 6+ atajadas a cuota ~8).
- Un tiro al arco que termina en gol no cuenta como atajada: el partido ideal es el que el rival ataca mucho y no la mete.
- Mostrar escalera de líneas con cuota y edge, no solo "la línea más alta que llega al 62%".

## 7. Suplente+
- Preferir extremos y mediapuntas que suelen salir entre el 60' y el 75'.
- Verificar que el equipo tenga en el banco un reemplazo que patee.
- Usar siempre las cifras con Suplente+ (cada titular más su reemplazo).

## 8. Cashout
- La mayor parte del dinero de estos tickets se cobró con cashout, no con el ticket verde.
- Se cerraron cuando a cada pata le faltaba un evento, entre el 60' y el 77'.
- Cobrado: 3 a 11 veces lo apostado, aprox. 30-50% del retorno potencial.
- Calculadora en vivo: cargar minuto y cuánto lleva cada pata -> estimar la probabilidad real de que salgan todas y compararla con lo que ofrece bet365.
- Ejemplo de lectura (estimación propia): con tres patas a las que les falta uno en ~25 min, probabilidad ~25-30%. Cerrar al 44% del potencial probablemente valía más que el ticket.
- Alertas: remates que caen a la mitad en el segundo tiempo, expulsiones, o una pata que depende de un suplente.

## 9. Advertencias (no ignorar)
- Los tickets analizados son solo los que salieron. Sin los perdidos no se puede saber si el método gana a largo plazo.
- Revisar capturas dudosas (ej. un ticket marcado ganado con una pata en rojo).
- Las probabilidades de ticket son aproximadas: no ajustan correlación entre patas.

## 10. Registro de apuestas
- Guardar para cada pata: cuota, edge al momento de apostar, últimos 10 vs. últimos 40, rival, y resultado.
- Después comparar si las patas con edge ganan más que las demás. Es la única forma de validar el método.
## Cambios de la auditoría del 28/12
- **Acierto principal: solo partidos de titular** (desde 10; si no hay tantos, todos). La app muestra los dos números. Simples, Techo, Armados y formatos eligen igual que antes: sus reglas se midieron con la muestra completa y no se tocaron.
- **Cuota de varias patas del mismo partido:** las sueltas multiplicadas, por 0,95 (2 patas), 0,80 (3) o 0,70 (4 o más). El valor sale de esa cuota.
- **Pata anulada sin saber la cuota de las demás:** el ticket ganado cuenta como devuelto hasta que cargues lo que cobraste.
- **Partido postergado o suspendido:** la pata queda para marcar a mano.
