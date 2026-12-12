# Vigía

**Cada peso, antes de girarlo.** Control preventivo del gasto de emergencia para instituciones públicas, ONG y cooperantes. Proyecto de código abierto para el GovTech Hackathon 2026 de Croma.

> Estado: piloto en Chocó. Mapa nacional con geometrías DANE, expedientes públicos, cobertura por señal, simulador de cupos y lectura local de XML sintético. No hay autorización de pagos, persistencia, validación DIAN/RUES ni extracción IA en producción.

## Dirección de producto vigente (issues #14–#18)

**Vigía es una plataforma especializada en inteligencia territorial y control previo del gasto de emergencia.** Su misión es proteger la capacidad de respuesta de la población afectada, no clasificar gobiernos como corruptos. Alcance nacional, piloto verificable en Chocó; cobertura explícita por fuente y territorio.

- Explorar: mapa nacional como entrada, con necesidades, actores, contratación y señales; clic a expediente y evidencia. Sin login para datos públicos.
- Verificar: una acción contextual para evaluar proveedor, precio, rubro, cupo y coordinación; registrar asignación, factura y recibido, y bloquear o autorizar dentro de una sesión de demostración auditable. No es un giro real.
- Metodología: fuentes, fechas, cobertura, reglas, score desglosado, limitaciones y mecanismo de corrección. No inferir fraude de un score.

Usuario principal: coordinador de emergencia y responsable financiero. Ciudadanía, periodistas y organismos de control consultan una versión pública minimizada. La coordinación 4W permite descubrir solapamientos entre actores sin presumir duplicidad. Mapa interactivo MapLibre/DIVIPOLA y motores SQL/TypeScript reutilizan el núcleo existente. Nada de ERP, chatbot genérico ni herramientas aisladas. La IA ayuda a extraer y clasificar con evidencia; las reglas determinísticas deciden. DIAN/RUES simulados conforme al reto. No declarar cobertura nacional, transacciones, integración o alertas reales antes de verificar.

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

## Producto

El mapa usa geometrías simplificadas del DANE, MapLibre bajo demanda, alternativa SVG y una lista navegable. El ejercicio de coordinación 4W contrasta una posible superposición y una propuesta complementaria con datos simulados; no bloquea compras ni acredita entregas reales. La cobertura analítica nacional sigue pendiente. Se reutilizan las consultas, filtros y componentes de Croma. Cuando no hay CLICKHOUSE_URL, la aplicación usa la API pública compartida de Croma (solo lectura, caché de una hora). Las señales se calculan sobre los resultados actuales sin consultas adicionales.

## Interfaz

[Especialización, benchmark y arquitectura de información](docs/PLATFORM.md) · [Backlog](https://github.com/AndreSierraM/vigia/issues).

Nueva página cívica: verificador interactivo, observatorio, filtros y evidencia SECOP. [Dirección visual y alcance](docs/FRONTEND.md). La simulación es independiente de la disponibilidad del observatorio.

- Mapa → Ver Chocó → municipio → Ver evidencia. Abre un expediente para contrastar su objeto y firma. Un importe contratado no representa dinero pagado.
- Verificar compra → reservar → registrar factura → confirmar recibido → autorizar. Todo ocurre en memoria y con datos simulados. Para probar el XML, reserva primero y usa «Verificar una factura de prueba» en lugar de «Registrar factura».
- `/api/stats` y `/api/v1/stats`: agregados y muestra minimizada con filtros públicos por municipio, modalidad, emergencia y texto. `/api/v1/passport?id=...`: expediente de un contrato destacado con los mismos filtros. Los históricos de proveedores se limitan a una referencia fechada sin consulta a servicios de pago. La fecha de firma no es una fecha de actualización.
- Las fichas públicas y el historial de simulación se descargan por separado. No comparten proveedores ni documentos. No introduzcas datos personales en búsquedas públicas.

## Documentación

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
