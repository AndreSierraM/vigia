# Vigía

**Cada peso, antes de girarlo.** Control preventivo del gasto de emergencia para instituciones públicas, ONG y cooperantes. Proyecto de código abierto para el GovTech Hackathon 2026 de Croma.

> Estado: piloto de contratación en Chocó, atlas censal nacional DANE 2018, expedientes y grafo contractual con evidencia, control preventivo simulado. ClickHouse Cloud, daños del terremoto y conciliación documental real aún pendientes. [Estado verificable y backlog](docs/ESTADO.md).

## Alcance del piloto

- **Explorar.** Mapa de Colombia, datos de contratación por sede en Chocó. Navega por municipio y contrasta los expedientes con SECOP. Una mención de emergencia no prueba relación con el sismo, y el monto contratado no demuestra un pago.
- **Verificar compra.** Sesión voluntaria con datos de prueba, independiente del mapa y de los proveedores reales. Sus acciones no autorizan desembolsos ni consultan DIAN o RUES.
- **Método.** Fuentes, cobertura, señales ponderadas con evidencia y limitaciones. Un dato ausente no equivale a bajo riesgo. El puntaje no atribuye fraude.

Orden de implementación: #2–#4 datos, #5–#8 inteligencia y evidencia, #9–#10 control e IA, #11–#12 mapa/producto, #14–#18 requisitos transversales desde el inicio, #13 validación/release. [Épica #1](https://github.com/AndreSierraM/vigia/issues/1).

## Hackathon

- [Reto oficial: Gasto de la emergencia con control previo](https://hack.usecroma.com/retos/gasto-de-la-emergencia)
- [Plantilla original](https://github.com/croma-labs/croma-clickhouse) · [Demo original](https://clickhouse.usecroma.com)
- [Documentación Croma](https://docs.usecroma.com) · [Catálogo de endpoints](https://api.croma.run/catalog)

| Criterio | Peso | Qué debe demostrar Vigía |
|---|---:|---|
| Impacto público | 30% | Detener una asignación fuera de cupo, un proveedor no validado, un posible sobrecosto y una factura duplicada antes del giro. |
| Solución técnica | 25% | Cupos dinámicos, conciliación y uso real de datos/IA con evidencia. |
| Innovación | 20% | Control vinculante dentro del flujo, no alertas posteriores al gasto. |
| Viabilidad | 15% | Complementar SECOP, operar de forma independiente y conservar auditoría. |
| Pitch | 10% | Mostrar el ciclo completo en 60–90 segundos. |

## Interfaz

El mapa utiliza límites simplificados del DANE, MapLibre bajo demanda, SVG de respaldo y una lista accesible. La geografía y el contexto censal nacional no significan cobertura nacional de contratación. Sin `CLICKHOUSE_URL`, la consulta usa Croma público en modo lectura. La [caché acotada](docs/AGGREGATE_CACHE.md) permite 60 s para agregados sin búsqueda, identifica respuestas antiguas y no oculta fallas del origen.

- **Mapa → Ver Chocó → municipio → Ver evidencia.** Abre un expediente para comprobar los datos y descargar su ficha. La fuente compartida solo ofrece hasta 12 destacados por consulta, sin paginación. Usa un filtro para consultar otro conjunto. **ID** busca una referencia pública canónica en esa selección, no en todos los contratos nacionales.
- **Verificar compra** abre el ejercicio separado. El historial y los archivos de prueba no se publican en el expediente real. Recargar borra el estado de la sesión.
- `/api/stats` y `/api/v1/stats`: agregados minimizados por municipio, modalidad, mención de emergencia y término público. `/api/v1/passport?id=...`: expediente con los mismos filtros. No introduzcas información personal.
- [Flujo, referencias y límites de búsqueda](docs/FRONTEND.md) · [Diseño](docs/VISUAL_REVIEW.md) · [Arquitectura](docs/PLATFORM.md) · [Backlog](https://github.com/AndreSierraM/vigia/issues).

## Documentación

[Estado verificable](docs/ESTADO.md) · [DANE y necesidades](docs/NECESIDADES.md) · [Investigaciones y evidencia](docs/COVERAGE_EVIDENCE.md).

| Archivo | Uso |
|---|---|
| [AGENTS.md](AGENTS.md) | Instrucciones obligatorias para agentes de desarrollo |
| [CLAUDE.md](CLAUDE.md) | Entrada de contexto para Claude Code |
| [docs/HACKATHON.md](docs/HACKATHON.md) | Requisitos, restricciones, evaluación y entregables |
| [docs/PRODUCT.md](docs/PRODUCT.md) | Público, flujo, diseño, alcance y métricas |
| [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) | Reglas financieras, arquitectura, tareas y criterios de aceptación |
| [docs/PRODUCT_BLUEPRINT.md](docs/PRODUCT_BLUEPRINT.md) | Diseño de producto y alcance |
| [docs/PILOT_ADOPTION.md](docs/PILOT_ADOPTION.md) | Plan de piloto y adopción |
| [docs/MAPA.md](docs/MAPA.md) | Geografía, cobertura y límites |
| [docs/DATA_CATALOG.md](docs/DATA_CATALOG.md) | Fuentes públicas e ingesta |
| [docs/CANONICAL.md](docs/CANONICAL.md) | Modelo analítico y normalización |
| [docs/RELEASE_CHECKS.md](docs/RELEASE_CHECKS.md) | Pruebas y límites del despliegue |
| [docs/RISK_METHODOLOGY.md](docs/RISK_METHODOLOGY.md) | Señales y cobertura |
| [docs/VIGIA_CLOUD.md](docs/VIGIA_CLOUD.md) | Conexión, permisos y reversión |
| [docs/DEMO.md](docs/DEMO.md) | Guion, datos sintéticos y escenarios de prueba |
| [docs/UPSTREAM.md](docs/UPSTREAM.md) | Documentación original de Croma, preservada |

## Ejecutar la base existente

Node.js 22+, pnpm 10.34.1. La plantilla usa Next.js 16, React 19, TypeScript, Tailwind CSS 4, shadcn/ui y ClickHouse.

```bash
git clone https://github.com/AndreSierraM/vigia.git
cd vigia
pnpm install
pnpm dev
```

Sin `CLICKHOUSE_URL`, el observatorio consulta la API pública de Croma en modo de lectura. Para desarrollar sin consumir créditos, sigue [ClickHouse local y pruebas de integración](docs/CLICKHOUSE.md). Las cifras sintéticas de `vigia_demo` se mantienen separadas de SECOP.

**Solo con una base propia vacía para datos reales**: configura en privado `CROMA_API_KEY`, `CLICKHOUSE_URL`, `CLICKHOUSE_DATABASE`, `CLICKHOUSE_USER` y `CLICKHOUSE_PASSWORD`. No uses la base de simulación. La ingesta consume créditos de Croma; el límite de llamadas no equivale a un límite monetario.

```bash
# Plan predeterminado: no llama a Croma ni inserta datos
pnpm ingest --department "Chocó" --from 2026-08-10

# Solo con destino aislado autorizado, cuota y permisos comprobados.
# Ejemplo de base vigia: reemplaza N por el presupuesto de intentos aprobado (1–100).
pnpm db:setup
pnpm ingest --department "Chocó" --from 2026-08-10 --execute --confirm-db vigia --max-requests N
pnpm db:smoke
pnpm dev
```

La aplicación original escucha en http://localhost:3020. El laboratorio se integra en el observatorio; las verificaciones operativas son simuladas. No se requieren credenciales reales de DIAN o RUES para el prototipo.

```bash
pnpm typecheck
pnpm lint
pnpm exec tsx --test tests/*.test.ts
pnpm build
```

No ejecutar cargas en Cloud antes de separar usuarios de lectura e ingesta, verificar permisos de solo lectura del tablero y comprobar la base. No subir secretos ni documentos de personas reales. No presentar datos de simulación como información oficial.

## Licencia y atribución

MIT. Derivado de [Croma + ClickHouse](https://github.com/croma-labs/croma-clickhouse); se conserva su licencia y atribución. Fuentes analíticas: SECOP I/II y DANE vía Croma. Geometrías simplificadas del [MGN 2025 · DIVIPOLA, DANE](https://geoportal.dane.gov.co/mparcgis/rest/services/Divipola/Serv_DIVIPOLA_MGN_2025/MapServer) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Vigía no representa ni sustituye a ninguna entidad pública.
