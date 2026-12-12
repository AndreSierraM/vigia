# Croma + ClickHouse

![Croma × ClickHouse: datos de gobierno, ahora en ClickHouse](docs/croma-clickhouse.png)

![Qué ha contratado el Estado en Chocó desde el terremoto](docs/inicio.png)

**Un tablero que responde una pregunta: qué ha contratado el Estado en Chocó desde el terremoto del 10 de agosto de 2026.**

Míralo funcionando en **[clickhouse.usecroma.com](https://clickhouse.usecroma.com)**.

Es una plantilla abierta del GovTech Hackathon 2026 para el reto de Reconstrucción. Puedes copiarla, cambiar el departamento o la pregunta, y tener tu propio tablero en minutos.

## Qué vas a ver

- **Cuánta plata se ha contratado**, en cuántos contratos y con cuántos contratistas.
- **Cuánto de eso menciona la emergencia**: terremoto, sismo, albergues, ayuda humanitaria.
- **Cómo se contrató**: de forma directa o con competencia entre varias ofertas.
- **Municipio por municipio**: la plata contratada al lado de la población y la pobreza de cada uno. Así se ve dónde hay más necesidad y dónde está llegando la contratación.
- **Los contratos más grandes**, cada uno con el enlace al contrato original en SECOP.

## Cómo funciona, en tres pasos

```mermaid
flowchart LR
    A["SECOP y DANE<br/>datos públicos del Estado"] -->|Croma los entrega<br/>ordenados| B["ClickHouse<br/>los guarda y hace las cuentas"]
    B -->|respuestas en<br/>milisegundos| C["El tablero<br/>lo que ve la gente"]
```

1. **Croma trae los datos.** Los contratos públicos viven en SECOP y el censo en el DANE. Croma es una API que entrega esos datos oficiales limpios y en un solo formato, sin tener que descargar archivos ni entender cada portal.
2. **ClickHouse los guarda y hace las cuentas.** ClickHouse es una base de datos hecha para sumar, contar y agrupar muchísimas filas muy rápido.
3. **El tablero muestra el resultado.** Es una página web hecha con Next.js que le pregunta a ClickHouse y pinta las respuestas.

## Así quedan los datos en ClickHouse

Después de la carga hay dos tablas. La primera tiene **un contrato por fila**: quién contrató, a quién, para qué, por cuánto y cuándo.

![Tabla de contratos en ClickHouse](docs/clickhouse-contratos.png)

La segunda tiene **un municipio por fila**: población, hogares, viviendas sin acueducto y pobreza.

![Tabla de municipios en ClickHouse](docs/clickhouse-municipios.png)

El tablero cruza las dos por el nombre del municipio.

## Filtros que responden al instante

![Tablero filtrado por contratos de emergencia](docs/filtros.png)

Puedes buscar una palabra, elegir un municipio, una modalidad de contratación o ver solo los contratos de emergencia. Cada opción muestra cuántos contratos tiene con los demás filtros puestos, así no llegas a una vista vacía. Con cada cambio, ClickHouse vuelve a leer todas las filas y rehace las cuentas. La línea gris bajo los filtros dice cuántas filas leyó y cuánto tardó.

Los filtros quedan en la dirección de la página, así que puedes compartir el enlace de lo que encontraste. Por ejemplo, [solo los contratos de emergencia](https://clickhouse.usecroma.com/?emergencia=1).

## Ponlo a correr

Necesitas tres cosas, todas gratis durante el hackathon:

| Qué | Para qué | Dónde |
|---|---|---|
| Node.js 22 o más nuevo, y pnpm | Correr el proyecto | [nodejs.org](https://nodejs.org) y `npm install -g pnpm` |
| Una llave de Croma | Traer los datos | [platform.usecroma.com](https://platform.usecroma.com), con el correo con el que te registraste al hackathon |
| Un servicio de ClickHouse Cloud | Guardar los datos | [clickhouse.com](https://clickhouse.com), con los créditos del grupo de WhatsApp de ClickHouse |

Luego, en la terminal:

```bash
git clone https://github.com/croma-labs/croma-clickhouse
cd croma-clickhouse
pnpm install
cp .env.example .env.local
```

Abre el archivo `.env.local` y llena cuatro datos:

```bash
CROMA_API_KEY=tu_llave_de_croma

CLICKHOUSE_URL=https://tu-servicio.clickhouse.cloud:8443
CLICKHOUSE_USER=default
CLICKHOUSE_PASSWORD=tu_contraseña
```

Los tres de ClickHouse salen del botón **Connect** de tu servicio, eligiendo **Node.js**.

Por último, tres comandos:

```bash
pnpm db:setup   # crea las dos tablas en ClickHouse
pnpm ingest     # trae los datos de Croma y los guarda
pnpm dev        # abre el tablero en http://localhost:3020
```

`pnpm ingest` tarda cerca de un minuto y va contando lo que carga:

```
30 municipios de Chocó con censo y pobreza multidimensional
2026-10-12 a 2026-12-12: 665 contratos
2026-08-10 a 2026-10-11: 815 contratos

1480 contratos cargados en ClickHouse con 19 llamadas a Croma
```

## Hazlo tuyo

**Otro departamento u otras fechas.** No hay que tocar código:

```bash
pnpm ingest --department "Valle del Cauca" --from 2026-08-10
```

**Otra pregunta.** Si trabajas con Claude Code, Cursor u otro agente, pídeselo en tus palabras. El archivo `AGENTS.md` ya le explica el proyecto. Ideas para empezar:

- "Agrega una sección con las adiciones en plata a los contratos de emergencia."
- "Muestra qué contratistas tienen multas o sanciones."
- "Agrega un mapa con los municipios coloreados por plata contratada por persona."
- "Cambia el caso a contratos de salud en La Guajira."

**Cuidar los créditos.** Cada llamada a Croma gasta créditos de tu plan. La carga se detiene sola a las 40 llamadas; para subir el tope usa `--max-requests 80`. Puedes repetir la carga sin miedo: ClickHouse se queda con la versión más reciente de cada contrato y no duplica.

## Para quien quiere ver el código

| Archivo | Qué hace |
|---|---|
| `scripts/ingest.ts` | Trae los contratos de SECOP y el censo del DANE desde Croma y los guarda en ClickHouse |
| `db/schema.sql` | Define las dos tablas |
| `src/lib/queries.ts` | Las seis consultas que alimentan el tablero |
| `src/lib/filters.ts` | Convierte los filtros de la página en condiciones de la consulta |
| `src/components/filters.tsx` | La barra de filtros, hecha con componentes de [shadcn/ui](https://ui.shadcn.com) |
| `src/app/page.tsx` | El tablero |
| `src/app/api/stats/route.ts` | Los mismos números en JSON, para usarlos desde otra aplicación |

## Lee los números con cuidado

- **El municipio es el de la entidad que contrata**, que no siempre es donde se ejecuta el contrato. Las entidades nacionales que contratan para Chocó desde Bogotá no aparecen.
- **"Menciona la emergencia" es una búsqueda de palabras** en el texto del contrato. Sirve para empezar a mirar, no reemplaza leer el contrato.
- **El censo es de 2018**, el más reciente del DANE.
- **Un contrato firmado no es plata ya pagada** ni obra terminada.

## Créditos

Datos de SECOP I y II (Colombia Compra Eficiente) y del DANE, vía [Croma](https://usecroma.com/es). Base de datos: [ClickHouse](https://clickhouse.com). Licencia MIT.
