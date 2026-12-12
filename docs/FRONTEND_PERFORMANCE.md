# Vigía · ajuste de interfaz y rendimiento

La portada conserva el mapa y el buscador. La lista se abre a propósito; se mantiene la distinción entre expedientes públicos y el verificador de compra, que es un ejercicio local y no registra pagos reales.

- La interfaz base y el buscador pueden aparecer antes de la respuesta de Croma. Los filtros con opciones y el mapa esperan sus propios datos. El mensaje de carga no presenta cantidades ficticias.
- El mapa mantiene Colombia y hasta dos departamentos recientes en memoria. Reutiliza polígonos e índices; evita generar la versión GeoJSON cuando el navegador usa la alternativa SVG. Se conservan las fuentes, el significado de los colores y la comparación con cortes equivalentes.
- En el expediente quedan arriba los importes de contrato, factura y pago, seguidos por la cobertura de evidencia. Se preservan las fuentes, la ficha JSON y la opción de impresión. Un dato ausente no es cero.
- Los cambios de la compra simulada no modifican reglas, descuentos, fuentes ni presupuesto: conservan la identidad de la reserva del usuario y no muestran el escenario en la página pública.

## Mediciones controladas

| Prueba antes → después | Resultado | Alcance |
| --- | --- | --- |
| Cabecera visible desde navegación | 1.983 → 186 ms | Chromium, 1440 px, respuesta Croma de prueba demorada 1.500 ms; una corrida por versión. |
| Buscador visible | 1.988 → 191 ms | Misma navegación. |
| Mapa disponible | 1.993 → 2.090 ms | Misma navegación; no mejora la latencia de la fuente ni garantiza que el mapa completo aparezca antes. |
| Volver a Chocó: decodificar geometría vs. reutilizar índice/forma | 1,641 ms → <0,001 ms | Comparación puntual de p95, 90 iteraciones en Node.js. No incluye red, WebGL ni primera apertura. |

Estas mediciones no estiman percentiles de producción ni velocidad de una base ClickHouse propia. El navegador nunca debe enviar secretos, documentos o datos del escenario de prueba a servicios externos.

En el verificador de compra, una pantalla de 320 × 568 px conserva 293 px de alto para el flujo tras reservar (antes, 16 px); el presupuesto completo se despliega a petición. El JS inicial pasó de 196.237 a 194.700 bytes gzip en la compilación aislada. El presupuesto (3.117 bytes) y los actores (4.145 bytes) se descargan al usar sus vistas. Diferir el código añade una solicitud al abrirlo; por sí solo no mide latencia.
