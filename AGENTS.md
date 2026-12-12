<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Vigía — instrucciones para todos los agentes

Lee primero [README.md](README.md), [docs/HACKATHON.md](docs/HACKATHON.md), [docs/PRODUCT.md](docs/PRODUCT.md), [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) y [docs/DEMO.md](docs/DEMO.md). Lee también [docs/ESTADO.md](docs/ESTADO.md), [docs/NECESIDADES.md](docs/NECESIDADES.md) y [docs/COVERAGE_EVIDENCE.md](docs/COVERAGE_EVIDENCE.md). Esos archivos son la fuente de verdad del producto y su estado; ESTADO distingue entregas verificadas de objetivos. El reto oficial prevalece sobre cualquier interpretación. Si hay conflicto, documenta la decisión; no inventes requisitos.

## Objetivo innegociable

Ganar el reto de gasto de emergencia con control previo mediante una demo corta, funcional y verificable: importación → extracción → validación de proveedor y cupo → asignación → conciliación de factura/recibido → autorización simulada o bloqueo. Impacto 30%, solución técnica 25%, innovación 20%, viabilidad 15%, pitch 10%. No hacer otro tablero sin acciones.

## Dirección de producto vigente (issues #14–#18)

**Vigía es una plataforma especializada en inteligencia territorial y control previo del gasto de emergencia.** Su misión es proteger la capacidad de respuesta de la población afectada, no clasificar gobiernos como corruptos. Alcance nacional, piloto verificable en Chocó; cobertura explícita por fuente y territorio.

- Explorar: mapa nacional como entrada, con necesidades, actores, contratación y señales; clic a expediente y evidencia. Sin login para datos públicos.
- Verificar: una acción contextual para evaluar proveedor, precio, rubro, cupo y coordinación; registrar asignación, factura y recibido, y bloquear o autorizar dentro de una sesión de demostración auditable. No es un giro real.
- Metodología: fuentes, fechas, cobertura, reglas, score desglosado, limitaciones y mecanismo de corrección. No inferir fraude de un score.

Usuario principal: coordinador de emergencia y responsable financiero. Ciudadanía, periodistas y organismos de control consultan una versión pública minimizada. La coordinación 4W permite descubrir solapamientos entre actores sin presumir duplicidad. Mapa interactivo MapLibre/DIVIPOLA y motores SQL/TypeScript reutilizan el núcleo existente. Nada de ERP, chatbot genérico ni herramientas aisladas. La IA ayuda a extraer y clasificar con evidencia; las reglas determinísticas deciden. DIAN/RUES simulados conforme al reto. No declarar cobertura nacional, transacciones, integración o alertas reales antes de verificar.

Orden de implementación: #2–#4 datos, #5–#8 inteligencia y evidencia, #9–#10 control e IA, #11–#12 mapa/producto, #14–#18 requisitos transversales desde el inicio, #13 validación/release. [Épica #1](https://github.com/AndreSierraM/vigia/issues/1).

## Frontend

Lee [docs/FRONTEND.md](docs/FRONTEND.md) y [docs/PLATFORM.md](docs/PLATFORM.md). Mantén una experiencia cívica sencilla, sin ERP. No afirmar que la demo verifica documentos reales o persiste operaciones hasta implementar esas capacidades.

## Stack UI obligatorio: shadcn/ui + Base UI + Tailwind CSS 4

Reutilizar la configuración ya instalada: components.json estilo base-nova, RSC/TSX, @base-ui/react, cmdk, lucide-react, class-variance-authority y src/components/ui. No reinstalar shadcn, no migrar a Radix/MUI/Ant Design ni añadir un segundo sistema UI.

- Inventariar Button, Dialog, Command, Popover, Input, InputGroup, Toggle y Textarea ya existentes. Reutilizarlos antes de crear wrappers. Añadir únicamente los componentes faltantes que resuelvan una necesidad concreta desde el registro oficial compatible con Base UI, revisando el diff: Sheet/Drawer, Select/Combobox, Tabs, Tooltip, Table, Skeleton, Alert, Badge, Progress y Separator según uso real. No instalar todos por defecto.
- Mapa MapLibre aislado como client island y cargado bajo demanda; shadcn se usa para controles, filtros, búsqueda, leyenda, paneles y estados, no para sustituir el motor geoespacial. Mantener tabla accesible alternativa.
- Unificar colores, tipografía, spacing, radios y estados mediante CSS variables semánticas en globals.css y utilidades Tailwind 4. Sustituir HEX repetidos y clases duplicadas en page.tsx, preventive.tsx y filters.tsx. Mantener estados de riesgo/validación/no datos con texto e iconos, contraste AA y foco visible. Usar Lucide existente, no otro paquete de iconos.
- Mantener RSC para layout, agregados y evidencia; client components solo en mapa, búsqueda, filtros y acciones. No duplicar datos en stores globales ni añadir React Query/Zustand si URL/estado local/RSC bastan. Evitar hidratación de tablas grandes y serializar solo DTO necesarios. No introducir Recharts si los gráficos actuales SVG/CSS cumplen; evaluar librería solo si interacción requerida lo justifica.
- Criterio de aceptación: sin dependencias UI duplicadas, sin componentes nuevos que repliquen primitivos existentes, navegación teclado y foco correcto en diálogos, diseño responsive, sin regresión funcional. Medir bundle por ruta, JS cliente y latencia antes/después; ejecutar lint/typecheck/build, pruebas de interacción de filtros y verificación. No declarar mejoras porcentuales sin medición.

Referencias: https://ui.shadcn.com/docs/components · https://ui.shadcn.com/docs/installation/next · https://base-ui.com/react/overview/quick-start · https://tailwindcss.com/docs/theme.

## Cómo trabajar

- KISS: mapa como entrada, expediente contextual y verificador con registro acumulado de demo. No forzar importación para consultar datos públicos. Reutiliza Next.js/React/TypeScript/Tailwind 4, componentes shadcn, Croma y ClickHouse. Nada de microservicios, Kubernetes, agentes autónomos, colas o CI nuevo salvo necesidad demostrada.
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


## Evidencia y cierre de issues
No cerrar issues sin evidencia de sus criterios, ni presentar ceros reportados como conciliados. No ejecutar Croma de pago desde frontend ni inferir subcontratos o daños por coincidencia. Consultar docs/ESTADO.md.
