<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Vigía — instrucciones para todos los agentes

Lee primero [README.md](README.md), [docs/HACKATHON.md](docs/HACKATHON.md), [docs/PRODUCT.md](docs/PRODUCT.md), [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) y [docs/DEMO.md](docs/DEMO.md). Esos archivos son la fuente de verdad del producto. El reto oficial prevalece sobre cualquier interpretación. Si hay conflicto, documenta la decisión; no inventes requisitos.

## Objetivo innegociable

Ganar el reto de gasto de emergencia con control previo mediante una demo corta, funcional y verificable: importación → extracción → validación de proveedor y cupo → asignación → conciliación de factura/recibido → autorización simulada o bloqueo. Impacto 30%, solución técnica 25%, innovación 20%, viabilidad 15%, pitch 10%. No hacer otro tablero sin acciones.

## Decisión de producto vigente: automatización primero

Vigía es un auditor preventivo automático, no un sistema de administración paralelo. La única interfaz operativa principal es una bandeja de compras/documentos. El responsable financiero conecta una fuente o importa un archivo (CSV/Excel, cotización o factura); el sistema extrae campos, busca evidencia Croma, identifica al proveedor, aplica reglas de cupo y detecta duplicados. Devuelve tres estados: listo para revisión/aprobación, requiere revisión, bloqueado, con motivo y acción concreta. Los registros se crean a partir de datos importados, no por formularios repetidos. El recibido y la autorización institucional solo se confirman por evidencia y personas/sistemas autorizados.

Configuración inicial una sola vez por emergencia: compromisos verificables por actor, rubros, topes, política de proveedores y responsables. Actualización automática por importación de compromisos, con historial y validación. Si falta un dato obligatorio, pedir únicamente el dato faltante; no asumirlo. El observatorio ciudadano se alimenta automáticamente de datos permitidos y agregados, sin exponer documentación privada.

El control previo real requiere que la solicitud llegue a Vigía antes de la asignación/giro y que el sistema institucional respete el resultado; SECOP por sí solo no permite bloquear ni conocer pagos de otras entidades. Sin integración autorizada, demostrar una autorización simulada, no un bloqueo real del Estado. DIAN y RUES se simulan conforme al reto. No prometer automatización de fuentes sin acceso ni inventar resultados.

## Cómo trabajar

- KISS: una bandeja, una acción de importar y una vista de resultado; configuración excepcional fuera del flujo cotidiano. Reutiliza Next.js/React/TypeScript/Tailwind 4, componentes shadcn, Croma y ClickHouse. Nada de microservicios, Kubernetes, agentes autónomos, colas o CI nuevo salvo necesidad demostrada.
- Antes de editar, inspecciona los archivos existentes y los docs de la versión instalada de Next.js. No dupliques funciones, esquemas ni librerías. Preserva el tablero original y sus filtros.
- Implementa primero una sección vertical que se pueda ejecutar de extremo a extremo. No cierres una tarea solo por crear componentes o escribir documentación.
- UI en español, código en inglés. Diseño sobrio, claro, accesible, mobile-first; botones concretos, errores accionables, sin etiquetas decorativas, gradientes, KPI falsos ni formularios innecesarios.
- Datos operativos sintéticos permitidos por el reto: identifícalos siempre como simulación. SECOP/DANE son fuentes reales y deben tener enlaces, fecha y alcance. No inventes resultados de DIAN/RUES/IA. No exponer cédulas, CUFE, RUT, beneficiarios finales ni soportes privados en el portal público.
- No confiar decisiones financieras a un LLM. Montos exactos, porcentajes en puntos básicos, reglas determinísticas y trazabilidad. La IA extrae y sugiere; nunca autoriza. Un riesgo no es una acusación.
- No afirmar que un contrato es gasto pagado o que una palabra prueba vínculo con el sismo. No inferir precios unitarios a partir de montos globales.
- En modo demo, evitar giros reales, simulación explícita de DIAN/RUES, no datos personales reales. Persistencia, autorización y concurrencia robustas son requisitos para producción, no se declaran listas hasta probarlas.

## Definition of Done

La operación principal funciona con datos controlados; el cupo se recalcula al cambiar compromisos/topes; se rechazan sobreasignación, proveedor no validado, CUFE duplicado, factura por encima de asignación y autorización sin soportes; errores no cambian el estado financiero. Verificar casos de límite exacto, reducción de presupuesto y concurrencia si hay persistencia multiusuario. Pruebas de comportamiento reales, sin tests que solo repitan el código, mocks excesivos o snapshot decorativos. Ejecuta typecheck, lint, build y pruebas relevantes; registra qué pasó y qué no se pudo ejecutar. No ocultes fallos ni uses aserciones para saltar reglas. Mantén docs alineados con el código.

## Mapa existente y notas de upstream



Base analítica heredada del GovTech Hackathon 2026. Lee contratos públicos de Colombia con la API de Croma, los guarda en ClickHouse y los muestra en un tablero en Next.js. La interfaz y los textos van en español; el código en inglés.

## Mapa

- `src/lib/croma.ts`: cliente de Croma. Un `POST` por endpoint con `Authorization: Bearer $CROMA_API_KEY`. La respuesta viene en `data`.
- `src/lib/clickhouse.ts`: `rows(sql, params)` para leer e `insert(table, values)` para escribir.
- `db/schema.sql`: el esquema. `pnpm db:setup` lo aplica y se puede correr varias veces.
- `scripts/ingest.ts`: la carga. `pnpm ingest --department "Chocó" --from 2026-08-10 --max-requests 40`.
- `src/lib/queries.ts`: todas las consultas del tablero, con sus tipos. `stats(filters)` las corre en paralelo y mide filas leídas y tiempo.
- `src/lib/filters.ts`: los filtros (`q`, `municipio`, `modalidad`, `emergencia`) viven en la URL. `where(filters)` devuelve la condición SQL y sus parámetros.
- `src/components/filters.tsx`: la barra de filtros, componente cliente del observatorio. Cambia la URL y el servidor vuelve a consultar. Usa shadcn/ui (`src/components/ui/`, estilo base-nova sobre Base UI); agrega más con `pnpm dlx shadcn@latest add <componente>`. Los colores de shadcn están en `src/app/globals.css`.
- `src/app/page.tsx` y `src/components/`: el tablero, con componentes de servidor.
- `GET /api/stats`: lo mismo que el tablero, en JSON. Acepta los mismos filtros, por ejemplo `/api/stats?emergencia=1&municipio=ISTMINA`.

## Croma

- Catálogo de endpoints, con el esquema de cada uno y sin llave: `https://api.croma.run/catalog`. Documentación: `https://docs.usecroma.com`.
- Cada llamada gasta créditos. El encabezado `x-ratelimit-remaining` dice cuántos quedan. No reintentes en bucle.
- Las búsquedas devuelven máximo 1.000 resultados por consulta (`total_is_exact: false` cuando hay más). Por eso `ingest.ts` parte el rango de fechas a la mitad hasta que cada tramo quepa.
- Otros endpoints de SECOP que sirven aquí: `processes-search` (procesos y precio base), `modifications-search` (adiciones), `sanctions-search` (multas a contratistas), `bidders-search` (quién ofertó y perdió), `profile` (todo sobre un NIT).
- Para cruzar con territorio: `/co/dane/census-municipalities/v1`, `/co/dane/municipal-ipm/v1`, `/co/terridata/series/v1`.

## ClickHouse

- Las tablas son `ReplacingMergeTree`: volver a cargar no duplica, pero hay que leer con `FINAL` (`FROM contracts FINAL`).
- Un alias es visible dentro del mismo `SELECT`. `sum(value) AS value` seguido de `sumIf(value, ...)` falla; usa otro nombre para el alias (`amount`). Lo mismo pasa con `any(provider) AS provider` y un `WHERE provider ...`.
- `is_emergency` es una columna `MATERIALIZED`. Para cambiar las palabras: `ALTER TABLE contracts MODIFY COLUMN is_emergency Bool MATERIALIZED ...` y luego `ALTER TABLE contracts MATERIALIZE COLUMN is_emergency`.
- Pasa valores de usuario como parámetros (`{name:String}` con `rows(sql, { name })`), nunca pegados al SQL.

## Agregar una consulta al tablero

1. Escribe el tipo y la consulta en `src/lib/queries.ts`, con `WHERE ${condition}` y `params` para que respete los filtros, y súmala a `stats()`.
2. Muéstrala en `src/app/page.tsx` dentro de un `<Section>`, con `<Bars>` o una tabla.
3. `pnpm typecheck && pnpm lint`.

## Agregar otra fuente

1. Busca el endpoint en el catálogo y agrega su tipo y su función en `src/lib/croma.ts`.
2. Agrega la tabla en `db/schema.sql` y corre `pnpm db:setup`.
3. Cárgala desde `scripts/ingest.ts` con `insert()`.

## Reglas adicionales heredadas

- No inventes datos. Si una tabla está vacía, el tablero muestra los pasos para cargarla.
- Los nombres de entidades, modalidades y estados se dejan como los publica la fuente.
- `.env.local` no se sube.
