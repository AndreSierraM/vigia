# Validación de release: Vigía

Estado: **prueba de ingeniería en entorno aislado**, no despliegue Cloud propio verificado. La raíz pública se mantiene disponible mientras se valida una nueva versión.

## Qué comprobamos

- TypeScript, ESLint y build Next.js de la integración. Las pruebas de dominio cubren reservas, duplicados, cupos, caída de aportes, XML, clasificación, proveedor, cobertura e ingesta. Volver a ejecutar después de cada modificación; no confundir este corte con pruebas del siguiente commit.
- En Chromium con la app construida: petición API de emergencia devolvió **46** (corte Croma), una consulta no válida devolvió **400**, no apareció el campo de documento del proveedor en el DTO. Mapa navegable Colombia → Chocó; se observó la aparición del SVG en **396 ms** en esta prueba local. No es p95 ni tiempo de carga de un móvil.
- Pasaporte: reserva → rechazo por falta de cupo → aporte → nueva reserva → retiro y congelación → recuperar cupo → factura → recibido → autorización simulada → intentar repetir factura y obtener bloqueo. Se probó Escape en el diálogo, ancho de 390 px sin desplazamiento horizontal y ficha JSON sin documento. La prueba no firma, no envía ni procesa pagos.
- Prueba cartográfica aislada y pesos de transferencia en [MAPA.md](MAPA.md). Censo/IPM indica contexto, no daño; fuera del corte piloto no se inventa contratación.

## Línea base HTTPS pública

Muestra inicial de tres solicitudes por ruta, sin concurrencia ni carga masiva. Son intervalos de duración total observados; no distinguen frío/caliente ni acreditan p95. Incluyen red, Vercel y origen compartido de Croma.

| Ruta | HTTP | Rango |
|---|---:|---:|
| Portada | 200 | 2,25–3,30 s |
| API sin filtros | 200 | 2,01–3,59 s |
| API emergencia | 200 | 2,11–3,02 s |
| API Quibdó | 200 | 2,28–2,88 s |

Objetivos aún no certificados: p95 caliente API <500 ms y mapa utilizable <3 s en red piloto. Pendientes: medición de memoria/bundle final, trazas/bytes de consulta y EXPLAIN en base propia, ingestión y uso de créditos reales, prueba de cobertura nacional, comparables reales, observación de adopción y comparativa de rendimiento contra último deploy. No habilitar una vista materializada, proyección o caché de escrituras sin conciliar deduplicación.

## Repetir sin agregar CI ni servicios pagos

```sh
pnpm typecheck
pnpm lint
pnpm build
node --import tsx --test tests/*.test.ts
VIGIA_CHROMIUM=/ruta/a/chromium node scripts/smoke-browser.mjs
```

El smoke necesita los puertos de loopback 3125 y 9148 libres; arranca y cierra sus procesos. Usa datos públicos de Croma y una simulación local. No subir expedientes a la demo. Para la base propia aplicar [VIGIA_CLOUD.md](VIGIA_CLOUD.md) y exigir fuente correcta, HTTPS, credencial SELECT, conteos conciliados y prueba de Preview antes de promover.

### Comprobación final de interfaz

La compilación integrada con MapLibre 5.15.0, shadcn/Base UI y Tailwind CSS 4 pasó typecheck, ESLint y **54 pruebas**. El smoke navegó dos veces: con respaldo accesible y con WebGL activo. La segunda comprobación esperó a que el canvas fuese visible y el SVG quedara oculto; demoró **1,95 s** en el entorno aislado con renderizado por software. Se volvió a verificar el diálogo, el ancho móvil, el expediente y los bloqueos. No es una medición de p95 en producción ni una afirmación de cobertura nacional de contratación.


## Auditoría posterior al atlas nacional
Ver [ESTADO.md](ESTADO.md). Se corrigió elegibilidad financiera sin soportes, se acotó la caché del atlas y cargador DANE y se actualizaron regresiones. No se repitió build ni E2E integral: DNS del entorno impide clonar GitHub. No trasladar resultados históricos al HEAD nuevo.

Validación focal de auditoría: módulo `financial-signals.ts` copiado con blob Git `ce276cbf1ba6fb79eae27f4fbfa84929c1d90442` comprobado; `tsc --noEmit --strict --target es2022` y 8 escenarios de aserciones Node 22 aprobados (0/0 sin soporte, totales no conciliados, 0/0 conciliado, exceso, ausencia, monto negativo, corte distinto, adiciones exactas). No equivale a ejecutar todos los tests del repo.
