# Gate financiero y de red (#42)

**Estado: parcial, solo local.** Referencia 0fa4ade, candidato: árbol que incluye este archivo.
No se accedió a ClickHouse Cloud ni se desplegaron proyecciones. La mejora medida es de
aislamiento y explicación del dato, no de rendimiento.

## Reproducción

Con dependencias del proyecto ya instaladas y sin credenciales. Los comandos de navegador
requieren Chromium y `playwright-core` disponibles localmente, un puerto 3185 libre y
Git con la referencia histórica para `--baseline`. Python necesita chDB local.

```sh
node --import tsx --test tests/{financial-gate,financial-network,contract-finance,contract-network-dedup,public-financial-capture,privacy}.test.ts
python scripts/financial-chdb.py
VIGIA_CHROMIUM=/ruta/al/chromium node scripts/financial-browser.mjs --baseline
VIGIA_CHROMIUM=/ruta/al/chromium node scripts/financial-browser.mjs
```

- **Paridad (23 pruebas focales aprobadas).** Captura pública SECOP/Croma del 12 de diciembre de 2026 a las 15:29:35.395 UTC:
  cinco contratos por $50.826.141.666,33 COP. Los 15 ID del historial sin importe no
  son subcontratos ni se suman. Facturado y pagado reportan 0,00, sin movimientos
  acreditados ni saldo conciliado. El control de Facturas y Plan de pagos de las
  22:44:02.796 UTC es otro corte: sin filas no significa que no hubo pagos.
  Los controles externos no entran al pasaporte. Ver [fuentes](FINANCIAL_SOURCES.md).
- **Solo fixtures.** La lista usa ID e importes de la captura y contactos y descripciones
  ficticios, no un resultado actual. La prueba del motor de $120 contratados, $100 facturados,
  $75 aplicados y $25 de saldo no constituye evidencia real. Incluye reingesta, abonos
  repartidos, remanentes, anticipos, retenciones, notas, reversos y conflictos de versión.
  El grafo acepta 80 nodos y 160 vínculos únicos y rechaza excedentes, sin inflar importes
  por roles. Los escenarios de alta conectividad y ciclos se ejercitan en código y SQL.
- **Navegador.** Next en modo producción (Webpack), Node 24.24, Chromium sin interfaz,
  1440×900 y 390×844, movimiento reducido. Lista → 9851042 → entidad → 10248403
  cambia $499.999.946 por $8.865.756.205; volver al origen restaura foco e importe.
  Se comprueban teclado, lista, paginación local, referencia de perfil sin importe,
  enlace directo `red=1`, consorcio sin identidad resuelta, expediente sin red, descarga, vista de impresión
  y ancho. Canarios sintéticos de cuentas, CUFE, persona, token y documento en la entrada:
  ausencia en HTML, RSC, JSON, navegación, consola y salida del servidor. Las interacciones
  con nodos no deben volver a la fuente. El código del grafo es diferido; la carga de los datos
  del grafo sigue siendo parte de la consulta del expediente.
- **JS.** Bytes decodificados acumulados al llegar desde la lista y bytes adicionales al
  abrir el grafo: referencia 826.995 + 5.915, candidato 833.231 + 17.238 (ambos anchos).
  No son bytes comprimidos ni una medición de red de producción.

## Lectura SQL, no latencia del servicio

chDB 4.5.1, motor 26.11.1.1, dos hilos, 131.072 contratos sintéticos, una parte,
mismo lote y corte. 30 pares por consulta y variante, alternando el orden. Frío limpia
marcas, bloques sin comprimir y condiciones; caliente repite de inmediato. No purga la
caché del sistema operativo. Se deshabilita la caché de resultados. El tiempo corresponde
a `elapsed()` de chDB, percentil de rango más próximo, en ms.

| Consulta | Referencia fría p50 / p95 | Candidata fría | Referencia caliente | Candidata caliente |
|---|---:|---:|---:|---:|
| Raíz | 7,94 / 15,80 | 8,83 / 17,50 | 6,38 / 14,09 | 7,04 / 12,48 |
| Vecinos | 15,77 / 24,22 | 17,66 / 29,95 | 15,22 / 22,26 | 17,74 / 25,56 |

| Consulta | Gránulos antes → después | Filas de almacenamiento | Bytes de almacenamiento antes → después | Respuesta JSONEachRow antes → después |
|---|---:|---:|---:|---:|
| Raíz | 1/16 → 1/16 | 16.384 | 24.652 → 24.662 | 121 → 141 |
| Vecinos | 16/16 → 16/16 | 262.144 | 11.039.317 → 12.612.181 | 3.176 → 3.810 |

Los contadores `storage_*_read()` pueden incluir varias fases de lectura de las mismas
filas. No se confunden con las 24 filas devueltas antes y 25 ahora: la última solo detecta
truncamiento. Las 24 primeras coinciden una a una. En una segunda fase se introduce un
registro atractivo del mismo día y distinto lote por duplicado; la consulta original lo
incluye y la nueva lo excluye. El filtro de lote añade trabajo. Se descartó la variante
`UNION ALL` con dos recorridos de 16/16 gránulos. La versión de lectura única sigue
recorriendo 16/16 en esta muestra: no atribuirle ahorro de coste ni extrapolarla al país.

**Pendiente para promover:** chDB carece de `system.query_log`; el máximo RSS del
proceso completo fue 394.244 KiB en Linux, no memoria por consulta. Faltan mediciones
aisladas con ese log, cachés reales, tráfico HTTP de extremo a extremo y volúmenes
representativos, revisión de la regresión de vecinos y prueba manual con lector de pantalla.
Sin ellas no recomendar índice, proyección o ampliación a producción. La salida JSON
medida arriba es la interna de SQL, no la descarga completa. El gate no valida bancos,
gastos, usuarios privados ni la accesibilidad de sitios externos.
