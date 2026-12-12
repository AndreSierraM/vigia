# ClickHouse para Vigía

| Modo | Fuente | Alcance |
|---|---|---|
| Sin `CLICKHOUSE_URL` | API pública de Croma, `croma-public` | Lectura de agregados del observatorio, sin base propia. Los 12 contratos destacados no son todo el conjunto. |
| Docker local, `vigia_demo` | ClickHouse OSS, `clickhouse-demo` | Simulación analítica aislada, tres contratos ficticios. Sin clave de Croma ni cuenta de nube. |
| Base propia con tablas completas | `clickhouse-direct` | Consultas SQL directas. Requiere cargar el esquema y los datos antes de apuntar el sitio a esa base. |
| Docker local, `vigia_secop` | datos.gov.co, SECOP I y II | Corte de contraste independiente. No se suma con Croma ni sustituye las tablas del tablero. |

El contenedor escucha únicamente en `127.0.0.1:8123`. No publiques el puerto ni apuntes Vercel a localhost: la Mac y Vercel son equipos distintos. Si el motor propio falla, no se hace pasar la respuesta de la API pública por una consulta a la base propia.

## Usar la simulación local

Requisitos: Docker con Compose v2 o superior, Node.js 22+, pnpm 10.34.1 y OpenSSL. Desde el directorio del proyecto, una vez instalado mediante `pnpm install --frozen-lockfile`:

```bash
# Solo la primera vez: crear un secreto exclusivamente local y no sobrescribirlo.
(
  set -eu
  umask 077
  mkdir -p "$HOME/.config/vigia"
  file="$HOME/.config/vigia/local-clickhouse.env"
  if [ ! -e "$file" ]; then
    set -C
    secret="$(openssl rand -hex 24)"
    printf '%s\n' 'export CLICKHOUSE_URL=http://127.0.0.1:8123' \
      'export CLICKHOUSE_USER=vigia' 'export CLICKHOUSE_DATABASE=vigia_demo' \
      "export CLICKHOUSE_PASSWORD=$secret" > "$file"
  fi
)
# Cada sesión:
source "$HOME/.config/vigia/local-clickhouse.env"
docker compose up -d --wait
pnpm db:setup
pnpm db:seed-demo
pnpm db:smoke
pnpm exec next dev --hostname 127.0.0.1 --port 3028
```

El volumen persiste al detener Docker con `docker compose stop`. La semilla se limita a `vigia_demo` local, nunca a Vercel ni a una tabla poblada. Si una carga se interrumpe, la prueba detectará el conjunto incompleto: no lo mezcles con una carga real. En otra terminal:

```bash
source "$HOME/.config/vigia/local-clickhouse.env"
VIGIA_SMOKE_URL=http://127.0.0.1:3028 pnpm db:smoke
```

La prueba contrasta SQL, filtros y API: 3 contratos por 20 millones de pesos, 2 de emergencia por 17 millones y 1 en Quibdó con mención de emergencia por 12 millones. Todo es ficticio; comprueba que la portada diga **Simulación local**. La prueba HTTP no envía credenciales a la aplicación.

## Contraste SECOP sin clave comercial

El corte de entidades con sede en Chocó se obtiene de [SECOP I](https://www.datos.gov.co/resource/f789-7hwg.json) y [SECOP II](https://www.datos.gov.co/resource/jbjy-vk9h.json). La contratación por sede de la entidad no equivale al lugar de ejecución, ni un registro firmado acredita giro o relación con el desastre.

```bash
source "$HOME/.config/vigia/local-clickhouse.env"
docker compose exec -T clickhouse sh -c 'clickhouse-client --user "$CLICKHOUSE_USER" --query "CREATE DATABASE IF NOT EXISTS vigia_secop"'
CLICKHOUSE_DATABASE=vigia_secop pnpm exec tsx scripts/ingest-secop.ts --write
```

La ingesta es independiente. Cada corte tiene una huella `batch` y se consulta por separado con `FROM vigia_secop.secop_public_contracts FINAL WHERE batch = …`. Repetir el mismo corte no duplica contratos. El script sin `--write` consulta y resume sin escribir. No configures la base del observatorio con esta tabla: no contiene todas sus columnas ni datos DANE.

## Datos reales propios

Usa una base separada que exista y un cliente de mantenimiento para `pnpm db:setup` y `pnpm ingest`; la clave Croma solo se requiere durante la ingesta. Revisa presupuesto y cobertura antes de presentar cifras. El tablero requiere `contracts` y `municipalities` y un usuario de solo lectura. Para una instancia remota, usa HTTPS, variables de servidor y ninguna clave en `NEXT_PUBLIC_*`. La nube y sus créditos de prueba no son necesarios para el modo Docker. No se usan estos montos analíticos para autorizar giros.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.

Censo/IPM: aplicar 001_canonical en base aislada, usar [NECESIDADES.md](NECESIDADES.md) y `vigia_loader` autorizado. No activar VIGIA_DANE antes de reconciliar las 63.954 filas previstas. No ejecutar el cargador en Vercel.
