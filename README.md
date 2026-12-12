# Croma + ClickHouse

![Qué ha contratado el Estado en Chocó desde el terremoto](docs/inicio.png)

Plantilla en Next.js para el reto de Reconstrucción del GovTech Hackathon 2026: trae de SECOP, con la API de [Croma](https://usecroma.com/es), cada contrato público firmado en un departamento desde el terremoto, lo guarda en [ClickHouse](https://clickhouse.com) y lo cruza con el censo y la pobreza de cada municipio.

![Contratación por municipio](docs/municipios.png)

## Correr

```bash
pnpm install
cp .env.example .env.local   # pon tu CROMA_API_KEY y los datos de ClickHouse
pnpm db:setup                # crea las tablas
pnpm ingest                  # Croma → ClickHouse
pnpm dev                     # http://localhost:3020
```

- **Croma**: tu llave está en [platform.usecroma.com](https://platform.usecroma.com). El plan Hobby está activo durante el evento.
- **ClickHouse Cloud**: copia la URL `https://...:8443`, el usuario y la contraseña de tu servicio en `.env.local`.
- **ClickHouse local**: `brew install --cask clickhouse` y `clickhouse server`. Los valores de `.env.example` ya apuntan ahí.

## Cambiar el caso

```bash
pnpm ingest --department "Valle del Cauca" --from 2026-08-10 --max-requests 60
```

`--max-requests` es el tope de llamadas a Croma por corrida (40 si no lo pasas). La carga se puede repetir: ClickHouse se queda con la versión más reciente de cada contrato.

## Cómo está hecho

| Archivo | Qué hace |
|---|---|
| `db/schema.sql` | Tablas `contracts` y `municipalities`. `is_emergency` lo calcula ClickHouse con una lista de palabras |
| `scripts/ingest.ts` | Recorre SECOP por rangos de fechas y carga censo e IPM del DANE |
| `src/lib/queries.ts` | Las seis consultas del tablero |
| `src/app/page.tsx` | El tablero |
| `src/app/api/stats/route.ts` | Los mismos números en JSON |

Si trabajas con Claude Code, Cursor u otro agente, `AGENTS.md` le explica el proyecto.

## Qué mirar con cuidado

- El municipio es el de la entidad que contrata, no siempre donde se ejecuta el contrato. Las entidades nacionales que contratan para el departamento desde Bogotá no aparecen.
- "Menciona la emergencia" es una búsqueda de palabras en el objeto del contrato. Sirve para empezar, no reemplaza leer el contrato.
- El censo es de 2018.

MIT · Hecho por [Croma](https://usecroma.com/es)
