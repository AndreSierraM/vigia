CREATE TABLE IF NOT EXISTS contracts
(
    id String,
    platform LowCardinality(String),
    entity String,
    entity_nit String,
    entity_level LowCardinality(String),
    entity_department LowCardinality(String),
    entity_city LowCardinality(String),
    municipality_key LowCardinality(String),
    provider String,
    provider_document String,
    object String,
    contract_type LowCardinality(String),
    modality LowCardinality(String),
    modality_justification String,
    status LowCardinality(String),
    value Float64,
    additions_value Float64,
    sign_date Nullable(Date),
    start_date Nullable(Date),
    end_date Nullable(Date),
    duration_days Nullable(Int32),
    url String,
    ingested_at DateTime DEFAULT now(),
    is_emergency Bool MATERIALIZED multiSearchAnyCaseInsensitiveUTF8(
        concat(object, ' ', modality_justification),
        ['terremoto', 'sismo', 'sísmic', 'emergencia', 'calamidad', 'reconstrucci', 'damnificad', 'urgencia manifiesta', 'albergue', 'ayuda humanitaria']
    )
)
ENGINE = ReplacingMergeTree(ingested_at)
ORDER BY (entity_department, id);

CREATE TABLE IF NOT EXISTS municipalities
(
    territory_code String,
    name String,
    municipality_key String,
    department_code LowCardinality(String),
    department LowCardinality(String),
    latitude Float64,
    longitude Float64,
    population UInt32,
    households UInt32,
    dwellings UInt32,
    dwellings_without_water UInt32,
    dwellings_without_electricity UInt32,
    ipm Nullable(Float32),
    ipm_rural Nullable(Float32),
    ingested_at DateTime DEFAULT now()
)
ENGINE = ReplacingMergeTree(ingested_at)
ORDER BY territory_code;
