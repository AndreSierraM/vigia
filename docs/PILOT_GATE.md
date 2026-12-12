# Vigía · comprobación del piloto (#28, #29)

**Corte:** árbol de trabajo posterior a `00dea96`, con el flujo editable de `625864d`, la conciliación de `a441bf2` y sin la capa pública de coordinación (`da87746`). El commit final corresponde al que incorpora este informe: `git log -1 --format=%H -- docs/PILOT_GATE.md`. No son resultados de producción, mediciones del jurado ni un vídeo.

## Prueba reproducible

En la raíz, con las dependencias instaladas y Chromium local:

```sh
node --import tsx --test tests/ledger.test.ts tests/actors-panel.test.ts tests/purchase-flow.test.ts
VIGIA_CHROMIUM=/ruta/a/chromium node scripts/pilot-browser.mjs
```

13/13 pruebas focales. La segunda orden usa Playwright, una copia temporal de Next en 127.0.0.1:3131, [respuestas sintéticas](../tests/fixtures/pilot-origin.mjs) y [factura de prueba](../public/factura-simulada.xml). No copia secretos ni llama a una entidad. La prueba falla ante error de navegador, intento de enviar el contenido de prueba o salida a un tercero. Los artefactos privados se excluyen de los JSON públicos y de la vista de impresión comprobada. Esta prueba no mide el servidor de datos.

| Tarea y alcance del cronómetro | 1440 × 900 | 390 × 844 |
|---|---:|---:|
| T1. Tras buscar «agua»: Chocó → Quibdó → Ver evidencia → Ver expediente → comprobar impresión y descargar JSON. Se excluye T3. | 1.618 ms | 718 ms |
| T2. Abrir la verificación voluntaria → ajustar cantidad → cuatro bloqueos y correcciones → autorización simulada → JSON, impresión y ancho del diálogo. | 2.332 ms | 1.683 ms |
| T3. Desde Quibdó comparar con Istmina, cambiar a Acandí sin datos y regresar a Quibdó. | 460 ms | 319 ms |

Una ejecución automatizada por tamaño, mismo proceso, escritorio primero. No comparar velocidades entre dispositivos: la segunda pasada reutiliza compilación. En escritorio hay tres acciones desde Chocó hasta el expediente; en móvil se añade «Lista y detalle». El término sintético privado no cambia la URL; la búsqueda pública requiere confirmación. Se comprobaron Tab, Enter, Escape y retorno del foco al disparador. En móvil se deshabilitó WebGL para recorrer el mapa alternativo. No se midieron lectura humana en cinco segundos, teclado exclusivo, lector de pantalla ni contraste WCAG completo. [Revisión visual y red](VISUAL_REVIEW.md).

## Evidencia por criterio y guion propuesto de 90 segundos

| Peso | Tiempo previsto | Acción y evidencia | Límite |
|---|---|---|---|
| Impacto 30 % | 0–15 s | Abrir territorio y evidencia. Sin ranking ni simulación en portada. T1 y T3, [script](../scripts/pilot-browser.mjs). El gris no representa cero; la sede no demuestra ejecución. | No se acredita cobertura nacional, ahorro ni impacto causal. |
| Innovación 20 % | 15–33 s | Abrir «Verificar compra». Propuesta de 30.000 L; descontar 56.000 L entregados de una necesidad de 80.000 L. Ajustar a 24.000 L × $2.000. No confundir posible solapamiento con fraude. [Actividad y aportes](../tests/actors-panel.test.ts). | Escenario de prueba aislado del expediente. La validación adicional del script registra actor, proveedor tardío y excepción de precio; comparables sintéticos, no tarifas de SECOP. |
| Técnica 25 % | 33–58 s | T2: rechaza proveedor sin validar. Con proveedor validado: $150 M × 40 % = $60 M, reserva $48 M, rechaza otros $15 M. Añadir $25 M y reservar. Retirar aporte congela por $3 M de exceso. **Restituirlo** antes de autorizar: $70 M − $63 M = $7 M libres. [Motor](../tests/ledger.test.ts). | La segunda reserva de $15 M sigue pendiente y no está pagada. Topes en sesión; no garantiza atomicidad multiusuario. |
| Viabilidad 15 % | 58–80 s | T2: abrir Soportes, importar XML de prueba, conciliar, rechazar duplicado y autorización sin recibido, indicar SIM-REC-001 y autorizar en simulación. [Conciliación y descarte](../tests/purchase-flow.test.ts). | No se comprueban contra DIAN/RUES la existencia legal, el RUT, los beneficiarios finales, la experiencia ni antecedentes. Sin persistencia, credenciales de producción ni giro real. |
| Pitch 10 % | 80–90 s | Mostrar saldo, historial y exportación de la sesión. Explicar cómo el control complementa SECOP y los sistemas internos de la entidad. | Guion, no vídeo grabado ni evaluación de personas. |

**Segundo recorrido opcional:** desde Contexto, «Cotizar por cajas» conserva la propuesta editable de diciembre. El escenario usa 180 cajas requeridas y 80 entregadas, no suma cajas a los litros del otro período. Ajustar a 100 y usar la mediana de $10.000. [Smoke con build local](../scripts/smoke-browser.mjs) cubre este camino distinto del piloto; exige el corte compatible, no se incluye en los tiempos anteriores.

**Antes de cerrar #29:** hacer validación humana con tres tareas, comprobar accesibilidad completa, registrar vídeo, medir p50/p95 en frío y caliente sobre un entorno comparable, JS por ruta, cuotas y caché, y verificar aparte origen, esquema y permisos de ClickHouse (#19–21). No inferirlos de una prueba de interfaz local ni declarar calidad de producción a partir del número de tests.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.
