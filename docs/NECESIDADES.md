# Necesidades y recuperación territorial

Captura pública de Croma/DANE: CNPV 2018, as_of 2026-10-10T18:47:43.838Z; IPM municipal 2018, as_of 2026-12-04T12:16:18.240Z. Tres páginas por fuente (500,500,122), 1122 códigos únicos, coincidencia código/nombre normalizado. Corresponde a unidades censales de 2018, no a 1122 municipios actuales. 57 indicadores por código: 9 conteos, 3 IPM y 15 privaciones por 3 dominios. Nulos preservados.

- GET /api/v1/necesidades?territorio=27 (o co): línea base separada de SECOP; no consume Croma desde cliente.
- Capas de mapa para IPM, déficit de acueducto, alcantarillado, electricidad, internet; panel población, hogares, edades y privaciones.
- ClickHouse: reutilizar v1_indicators; `pnpm exec tsx scripts/ingest-dane.ts` dry-run; escritura sólo desde operador privado con rol `vigia_loader`, destino HTTPS Cloud o loopback y credenciales, no Vercel, y `--write NOMBRE_DB` coincidente. Activar VIGIA_DANE=1 después de verificar la carga. La lectura municipal consulta el corte de captura; si falta evidencia vuelve a la copia histórica y lo indica. Nacional usa agregados de la copia, no promedia IPM.
- El terremoto del 10 de agosto de 2026 requiere datos separados de EDANPRI/PAE (https://portal.gestiondelriesgo.gov.co/pae), circular EDAN https://repositorio.gestiondelriesgo.gov.co/handle/20.500.11762/41884 y PAE https://repositorio.gestiondelriesgo.gov.co/handle/20.500.11762/41894. Censo no acredita afectación, beneficiarios actuales ni daño.
- No se infiere necesidad financiera de una privación. Relación contrato–territorio–necesidad debe tener fuente y corte, distinguir sede y ejecución. Issues #34–#38.
- Pendiente: verificar datos en ClickHouse Cloud, integración PAE/EDANPRI, crosswalk geográfico certificado y pruebas integrales.


> Estado vigente y criterios de cierre: [ESTADO.md](ESTADO.md). Los resultados de pruebas anteriores corresponden a su corte histórico, no certifican cambios posteriores.
