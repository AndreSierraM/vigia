# Plano del servicio de Vigía

Complementa [Producto](PRODUCT.md) y [Plataforma](PLATFORM.md). No modifica el diseño map-first vigente.

## Plano del servicio

| Momento | Visible | Detrás / fuente de verdad | Si no hay evidencia |
|---|---|---|---|
| Explorar | Cobertura, corte, expediente y fuente. | Datos analíticos SECOP/DANE vía Croma o ClickHouse con linaje; no es saldo de caja. | Gris y texto «sin datos», no 0. |
| Verificar compra | Solicitud, rubro, tope y evidencias. | En demo: registro de sesión, reglas versionadas y compromisos simulados. En piloto: el sistema institucional sigue siendo el registro oficial. | Revisión o bloqueo explícito, no “aprobado” inferido. |
| Cambiar compromiso | Nuevo límite, diferencia y efecto en obligaciones. | Cálculo de cupo sobre compromisos vigentes; motivo e historial. | Congelar nuevas asignaciones de rubro excedido; no borrar obligaciones. |
| Recibir / autorizar | Recibido, factura, decisión y auditoría. | Control por rol y referencia idempotente; demo no persiste ni gira fondos. | Bloqueo si falla soporte, duplicidad o acumulado. |
| Compartir | Ficha versionada con alcance y fuentes. | Solo referencias y datos permitidos; hash, si se usa, prueba integridad, no certificación. | Indicar no concluyente sin esconder detalle. |

## Qué se mide

Tiempo para llegar de municipio a evidencia (3 acciones objetivo), tiempo de decisión con el mismo caso antes/después, proporción de autorizaciones con soportes, coincidencia de casos de frontera y duplicados, cobertura/fecha de fuentes y proporción revisada de alertas. Son **criterios de validación**, no ahorro ni impacto ya obtenido. Ver [Piloto y adopción](PILOT_ADOPTION.md).


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.
