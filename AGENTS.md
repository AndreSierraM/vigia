<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Croma + ClickHouse

Plantilla del GovTech Hackathon 2026. Lee contratos públicos de Colombia con la API de Croma, los guarda en ClickHouse y los muestra en un tablero en Next.js. La interfaz y los textos van en español; el código en inglés.

## Mapa

- `src/lib/croma.ts`: cliente de Croma. Un `POST` por endpoint con `Authorization: Bearer $CROMA_API_KEY`. La respuesta viene en `data`.
- `src/lib/clickhouse.ts`: `rows(sql, params)` para leer e `insert(table, values)` para escribir.
- `db/schema.sql`: el esquema. `pnpm db:setup` lo aplica y se puede correr varias veces.
- `scripts/ingest.ts`: la carga. `pnpm ingest --department "Chocó" --from 2026-08-10 --max-requests 40`.
- `src/lib/queries.ts`: todas las consultas del tablero, con sus tipos. `stats(filters)` las corre en paralelo y mide filas leídas y tiempo.
- `src/lib/filters.ts`: los filtros (`q`, `municipio`, `modalidad`, `emergencia`) viven en la URL. `where(filters)` devuelve la condición SQL y sus parámetros.
- `src/components/filters.tsx`: la barra de filtros, el único componente de cliente. Cambia la URL y el servidor vuelve a consultar. Usa shadcn/ui (`src/components/ui/`, estilo base-nova sobre Base UI); agrega más con `pnpm dlx shadcn@latest add <componente>`. Los colores de shadcn están en `src/app/globals.css`.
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

## Reglas

- No inventes datos. Si una tabla está vacía, el tablero muestra los pasos para cargarla.
- Los nombres de entidades, modalidades y estados se dejan como los publica la fuente.
- `.env.local` no se sube.
