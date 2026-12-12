# Vigía

**Cada peso, antes de girarlo.** Control preventivo del gasto de emergencia para instituciones públicas, ONG y cooperantes. Proyecto de código abierto para el GovTech Hackathon 2026 de Croma.

> Estado actual: fork de la plantilla Croma + ClickHouse. La definición del producto y su alcance están documentados; el flujo transaccional, las integraciones y la demo de Vigía todavía deben implementarse y verificarse. No es un sistema autorizado de pagos.

## Qué resolvemos

Una emergencia moviliza recursos dispersos. Vigía automatiza la revisión de compras y soportes antes de autorizar recursos. El responsable financiero importa un archivo o documento que ya existe y recibe un dictamen con evidencia, cupo disponible y motivo de cualquier bloqueo. No tiene que volver a registrar manualmente la compra en otra plataforma.

## Decisión de producto vigente: automatización primero

Vigía es un auditor preventivo automático, no un sistema de administración paralelo. La única interfaz operativa principal es una bandeja de compras/documentos. El responsable financiero conecta una fuente o importa un archivo (CSV/Excel, cotización o factura); el sistema extrae campos, busca evidencia Croma, identifica al proveedor, aplica reglas de cupo y detecta duplicados. Devuelve tres estados: listo para revisión/aprobación, requiere revisión, bloqueado, con motivo y acción concreta. Los registros se crean a partir de datos importados, no por formularios repetidos. El recibido y la autorización institucional solo se confirman por evidencia y personas/sistemas autorizados.

Configuración inicial una sola vez por emergencia: compromisos verificables por actor, rubros, topes, política de proveedores y responsables. Actualización automática por importación de compromisos, con historial y validación. Si falta un dato obligatorio, pedir únicamente el dato faltante; no asumirlo. El observatorio ciudadano se alimenta automáticamente de datos permitidos y agregados, sin exponer documentación privada.

El control previo real requiere que la solicitud llegue a Vigía antes de la asignación/giro y que el sistema institucional respete el resultado; SECOP por sí solo no permite bloquear ni conocer pagos de otras entidades. Sin integración autorizada, demostrar una autorización simulada, no un bloqueo real del Estado. DIAN y RUES se simulan conforme al reto. No prometer automatización de fuentes sin acceso ni inventar resultados.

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

## Producto: una sola bandeja

**Importar → analizar automáticamente → resolver excepciones o aprobar.** Presupuesto, proveedores, facturas y conciliación son capacidades internas del motor, no módulos que el usuario deba recorrer. El resumen presupuestal y la evidencia se muestran en contexto. El observatorio original sigue disponible como fuente de referencia.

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
cp .env.example .env.local
# Configurar CROMA_API_KEY, CLICKHOUSE_URL, CLICKHOUSE_USER, CLICKHOUSE_PASSWORD
pnpm db:setup
pnpm ingest --department "Chocó" --from 2026-08-10 --max-requests 40
pnpm dev
```

La aplicación original escucha en http://localhost:3020. La ruta de Vigía se añadirá sin eliminar el observatorio. No se requieren credenciales reales de DIAN o RUES para el prototipo.

```bash
pnpm typecheck
pnpm lint
pnpm build
```

No subir secretos ni documentos de personas reales. No presentar datos de simulación como información oficial.

## Licencia y atribución

MIT. Derivado de [Croma + ClickHouse](https://github.com/croma-labs/croma-clickhouse); se conserva su licencia y atribución. Fuentes analíticas: SECOP I/II y DANE vía Croma. Vigía no representa ni sustituye a ninguna entidad pública.
