# Mapa territorial de Vigía

**Cobertura de límites:** Colombia, 32 departamentos y Bogotá D. C., 1.122 polígonos municipales y áreas no municipalizadas. **Cobertura de contratación:** el corte de Chocó de la consulta actual. Se representa la sede de la entidad, no el lugar de ejecución. Ninguna ubicación identifica una persona ni una dirección exacta.

## Fuente y transformación

Departamento Administrativo Nacional de Estadística - DANE: [www.dane.gov.co](https://www.dane.gov.co/). [MGN DIVIPOLA 2025](https://geoportal.dane.gov.co/mparcgis/rest/services/Divipola/Serv_DIVIPOLA_MGN_2025/MapServer), [condiciones de uso](https://geoportal.dane.gov.co/acerca-del-geoportal/licencia-y-condiciones-de-uso/) y [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Vigía simplifica y reproyecta la geometría; el DANE no es responsable de los indicadores.

Con Python 3 y curl: `python3 scripts/map-dane.py` solicita las capas 319 y 317 del FeatureServer oficial, comprueba códigos, conteos y presencia de San Andrés y Providencia y regenera `public/territorios/`. Solo la regeneración requiere conexión al DANE. Se usan anillos WGS84 con tolerancia de 0,008° para departamentos y 0,0025° para municipios, 0,0001° para el archipiélago, cuadrícula común por vista y trazados SVG con relleno par/impar. No son linderos jurídicos. La simplificación por entidad puede generar pequeñas discontinuidades entre vecinos; no hay validación topológica de aristas compartidas.

## Consultar

- Entrar por departamento y luego municipio con clic, Enter o Espacio, o usar la lista y el buscador por nombre o código. Acercar ajusta los límites a la selección. «Ver evidencia» abre los hallazgos por municipio manteniendo los demás filtros. Ejemplo: `/?mapa=27&divipola=27001&capa=contracts`.
- Capas: valor contratado (COP), cantidad de contratos, valor de contratos con menciones de emergencia (COP, no prueba de irregularidad) e IPM municipal (%). El IPM no se agrega por promedio simple. El panel indica el corte por fechas de firma cuando está disponible. Los verdes representan tramos en raíz cuadrada respecto al máximo visible. Gris: dato ausente; blanco: cero conocido.
- No repartir un agregado único entre territorios. El adaptador prioriza DIVIPOLA y comprueba nombre. Si falta código, acepta solo nombre normalizado único dentro del departamento conocido. Descarta multiterritorio con barra, discrepancias y duplicados ambiguos. Por eso no se debe inferir el total sumando polígonos coloreados. La tabla de municipios funciona sin el mapa.

## Motor y respaldo

[MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) se carga bajo demanda en el navegador al acercarse a la vista del mapa, después de verificar WebGL 2. El estilo solo emplea polígonos DANE locales, sin tokens, fuentes, imágenes ni servidores de teselas externos. Para estas vistas jerárquicas de hasta 125 entidades no se necesita [PMTiles](https://maplibre.org/maplibre-gl-js/docs/examples/pmtiles-source-and-protocol/). El zoom usa los límites WGS84 y el cambio de métrica actualiza el estado por identificador vía `feature-state`, sin descargar otra geometría. La lista HTML y los filtros permanecen disponibles con o sin WebGL.

El JSON de cada vista conserva un único trazado por entidad y una transformación de cuadrícula reversible (`frame`). La isla convierte ese trazado a MultiPolygon GeoJSON para MapLibre. En esta edición todos los anillos son exteriores; el regenerador rechaza cambios de orientación que exijan tratar huecos. El SVG reutiliza los trazados antes de completar la carga de WebGL y como respaldo ante fallos. No se descargan contratos individuales para pintar el mapa.

## Medición del respaldo SVG

Microprueba local de SVG: Chromium headless 158, CPU limitada ×4, visor 600×390, 30 reconstrucciones de trazados con lectura de límites y 60 cuadros de cambios de color. Se mide p95 del trabajo de DOM, no tiempo total de carga, interacción React ni latencia del servidor. No es una comparativa entre motores ni medición en un móvil físico.

| Vista | Formas | Bytes JSON | Bytes gzip -9 | p95 DOM | FPS |
| --- | ---: | ---: | ---: | ---: | ---: |
| Colombia | 33 | 63.565 | 23.287 | 2,7 ms | 60,0 |
| Chocó | 31 | 40.224 | 15.528 | 1,5 ms | 59,0 |
| Antioquia | 125 | 72.995 | 28.784 | 7,0 ms | 55,3 |

Validar con `node --import tsx --test tests/territory*.test.ts`. Para repetir la microprueba en una máquina con Playwright disponible y Chromium externo: `CHROMIUM_PATH=/ruta/a/chromium node scripts/bench-map.cjs`. No instalar estas herramientas en producción.

Pendientes para ampliar cobertura: agregados nacionales y score con denominador por territorio; compromisos de simulación en capa independiente y solo donde existan ubicaciones respaldadas. No se inventan métricas ni se asignan coordenadas a compromisos sin geografía.

## API territorial

`GET /api/v1/territorios?nivel=municipio&departamento=27&bbox=-76.7,5.68,-76.64,5.71`. Nivel por defecto: `departamento`. El nivel `municipio` requiere el código departamental de dos dígitos. El recuadro WGS84 opcional sigue el orden oeste,sur,este,norte y selecciona por intersección de envolventes (puede incluir territorios vecinos), no por puntos ni por prorrateo. Admite los filtros públicos `municipio`, `modalidad`, `emergencia` y `q`; no acepta parámetros desconocidos ni repetidos. `covered` cuenta territorios con métricas disponibles entre los `total` visibles. Una zona fuera del piloto devuelve `metrics: null` sin consultar Croma. La página reutiliza los mismos agregados en memoria; no hace una segunda petición a esta ruta.
