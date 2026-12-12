# Revisión de interfaz: mesa de trabajo territorial

## Lo que vimos antes de intervenir

Capturas del release 00dea96 en navegador real: 1440×900 y 390×844. El mapa móvil arrancaba alrededor de y=640, después de varias filas de filtros, estatus y totales. En escritorio, una tarjeta verde repetía el mismo importe que el resumen y una lista desplazable de regiones sin datos competía con el mapa. La cartografía funcionaba, pero la jerarquía trataba seleccionar territorio, leer el corte e iniciar una compra como acciones del mismo nivel.

## Dirección

- **El mapa es el espacio de trabajo**, no una tarjeta de un dashboard. En escritorio se complementa con un panel territorial con una cifra principal, volumen, fuente, corte, comparación y una acción. En móvil se priorizan mapa, selección y comparación por encima de los filtros avanzados.
- **Una sola barra de consulta y una señal clara del contexto.** Conservar el evento, lugar, corte y alcance de la fuente. Abrir filtros secundarios donde se necesiten. Los cambios conservan la selección y navegación; atrás vuelve al contexto.
- **Tipo editorial, cifras tabulares y separadores finos.** Fondo hueso, tinta oscura, verde solo para acción o selección. Ámbar para revisión; rojo para bloqueo; gris con texto explicativo para dato ausente. No usar verde para “sin evidencia”. Estética sin hero, degradados, píldoras decorativas ni replicar un mismo KPI.
- **Del mapa al expediente.** No mostrar un ranking por monto ni resultados crudos en la portada: el volumen no es relevancia. Las filas de evidencia aparecen al buscar, aplicar filtros o abrir Expedientes y se leen como un registro (fecha, entidad, modalidad, importe, estado y acción), no como tarjetas intercambiables. Indicar el límite de la muestra y no inferir lugar de ejecución por sede. Método queda como consulta secundaria. La ficha debe distinguir dinero contratado, facturado y pagado. Sin evidencia, mostrar un guion y explicar el motivo.
- **Una compra tiene un recorrido.** Contexto y actor → propuesta y evidencia → reserva → factura y recibido → decisión. El saldo, las condiciones y el historial acompañan el progreso. La simulación no se confunde con un expediente real, no emite pagos y no oculta errores para “hacer avanzar” el formulario.

## Tres tareas para el gate

1. En menos de tres acciones tras elegir Chocó: seleccionar Quibdó, abrir los hallazgos y llegar a un expediente. Volver debe conservar terreno, filtros y capa. Identificar qué significa gris y distinguir sede de ejecución.
2. Desde el contexto: abrir verificación, bloquear solicitud sin cupo, sumar un aporte, completar una reserva, bloquear factura duplicada y comprobar qué queda pendiente sin recibido. Confirmar recibido y ver la autorización simulada y el historial, no un pago.
3. Comparar territorios con igual métrica, unidad y corte; al elegir uno sin cobertura, leer el motivo y no una cifra cero. La coordinación de prueba se verifica solo al abrir «Verificar compra»; ni el mapa ni el expediente público muestran litros o cifras ficticias.

Repetir en 1440×900 y 390×844, teclado y fallback sin WebGL. Anotar tiempos, clics, contraste/foco, truncamientos y qué flujos quedaron fuera de alcance. Un resultado técnico no reemplaza evaluación real de participantes ni prueba cobertura nacional.

### Referencia de servicio antes del rediseño

En el release 00dea96, cinco solicitudes públicas no concurrentes a la API de emergencia: cuatro respuestas válidas con 46 contratos y una sin respuesta dentro de la prueba. Hubo un miss de 4,89 s y tres hits de 1,96–2,20 s de tiempo total desde el entorno de pruebas. Mediana de respuestas completadas: 2,18 s. No es p95 ni mide solo el servidor. Repetir con la interfaz final sin atribuir a la UI mejoras de red que no se hayan medido.

### Observación de rediseño

En la revisión de desarrollo a 390×844, la cartografía pasó de comenzar cerca de y=640 a cerca de y=278. Esto mide posición, no rendimiento. El mapa público deja de ofrecer el ejemplo sintético y mantiene visibles la fuente y la cobertura real. El escritorio carga sin tabla, ranking ni metodología abierta. Expedientes se abre por acción, filtros o ID; Método se consulta por separado.
