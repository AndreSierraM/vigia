# Vigía

**Cada peso, antes de girarlo.** Control preventivo del gasto de emergencia para instituciones públicas, ONG y cooperantes. Proyecto de código abierto para el GovTech Hackathon 2026 de Croma.

> Estado actual: fork de la plantilla Croma + ClickHouse. Observatorio heredado y laboratorio de reglas incorporado; la extracción IA, las integraciones y el flujo persistente siguen pendientes de implementación y verificación. No es un sistema autorizado de pagos.

## Dirección vigente: potenciar el observatorio original

La entrada del producto es la página de Croma + ClickHouse. No se exige importar archivos, registrar actores ni configurar presupuesto para consultar los datos públicos. Se priorizan señales automáticas y referencias verificables a partir de los resultados ya disponibles. Una acción opcional permite simular el control previo con presupuesto, proveedores, facturas y recibidos sintéticos claramente separados del contrato SECOP seleccionado. La demo no bloquea giros reales ni valida DIAN/RUES. No añadir PostgreSQL, ERP, bandeja de documentos, mapas o módulos nuevos como prerrequisito de la experiencia pública.

La demostración de reglas por sí sola no completa el reto: el siguiente incremento debe conectar evidencia real del proveedor, comparables con unidades si están disponibles y un ciclo de registro/conciliación mínimo. El reto pide actores, topes, proveedor, asignación, factura y recibido; no confundir transparencia posterior con control previo. Mantener la configuración y el flujo sintético mínimos, con evidencias explícitas.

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

## Producto

Observatorio automático en la página inicial y laboratorio de control previo opcional. Se reutilizan las consultas, filtros y componentes de Croma. Cuando no hay CLICKHOUSE_URL, la aplicación usa la API pública compartida de Croma (solo lectura, caché de una hora). Las señales se calculan sobre los resultados actuales sin consultas adicionales.

## Interfaz

Nueva página cívica: verificador interactivo, observatorio, filtros y evidencia SECOP. [Dirección visual y alcance](docs/FRONTEND.md). La simulación es independiente de la disponibilidad del observatorio.

## Documentación

| Archivo | Uso |
|---|---|
| [AGENTS.md](AGENTS.md) | Instrucciones obligatorias para agentes de desarrollo |
| [CLAUDE.md](CLAUDE.md) | Entrada de contexto para Claude Code |
| [docs/HACKATHON.md](docs/HACKATHON.md) | Requisitos, restricciones, evaluación y entregables |
| [docs/PRODUCT.md](docs/PRODUCT.md) | Público, flujo, diseño, alcance y métricas |
| [docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md) | Reglas financieras, arquitectura, tareas y criterios de aceptación |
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
pnpm db:setup
pnpm ingest --department "Chocó" --from 2026-08-10 --max-requests 40
pnpm db:smoke
pnpm dev
```

La aplicación original escucha en http://localhost:3020. El laboratorio se integra en el observatorio; las verificaciones operativas son simuladas. No se requieren credenciales reales de DIAN o RUES para el prototipo.

```bash
pnpm typecheck
pnpm lint
pnpm build
```

No subir secretos ni documentos de personas reales. No presentar datos de simulación como información oficial.

## Licencia y atribución

MIT. Derivado de [Croma + ClickHouse](https://github.com/croma-labs/croma-clickhouse); se conserva su licencia y atribución. Fuentes analíticas: SECOP I/II y DANE vía Croma. Vigía no representa ni sustituye a ninguna entidad pública.
