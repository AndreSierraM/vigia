# Vigía

**Cada peso, antes de girarlo.** Control preventivo del gasto de emergencia para instituciones públicas, ONG y cooperantes. Proyecto de código abierto para el GovTech Hackathon 2026 de Croma.

> Estado actual: fork de la plantilla Croma + ClickHouse. La definición del producto y su alcance están documentados; el flujo transaccional, las integraciones y la demo de Vigía todavía deben implementarse y verificarse. No es un sistema autorizado de pagos.

## Qué resolvemos

Una emergencia moviliza recursos de múltiples actores, pero la información queda dispersa. Vigía propone que un responsable financiero pueda registrar un compromiso de financiación, validar un proveedor, reservar cupo y conciliar factura y recibido **antes de autorizar un giro**. Las reglas impiden aprobar operaciones que incumplan los límites; una persona autorizada conserva la decisión y la responsabilidad.

Usuario inicial: responsable financiero de una alcaldía o entidad ejecutora. Coordinadores configuran rubros; operadores registran solicitudes; revisores validan soportes. Ciudadanía y donantes consultan información agregada sin acceder a documentos privados.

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

## Producto: tres pasos, no siete módulos

1. **Presupuesto**: actores, compromisos respaldados, rubros y topes ajustables.
2. **Nueva compra**: proveedor, necesidad, cantidad/unidad/precio, validación y asignación.
3. **Factura y recibido**: extracción documental, duplicados, cuadre y autorización simulada.

Un resumen muestra comprometido, asignado, facturado, autorizado, saldo y bloqueos; el observatorio original aporta contexto SECOP/DANE. No realizar transferencias bancarias en el MVP.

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
