-- Additive, isolated v1 objects. Apply only in the destination selected by the operator.
-- Nullable facts remain unknown. No names, personal IDs, free text or documents in staging.
CREATE TABLE IF NOT EXISTS v1_staging (
    source String, batch String, platform LowCardinality(String), record_id String,
    record_type LowCardinality(String), raw_ref String, payload_sha256 String,
    as_of Date, ingested_at DateTime64(3, 'UTC') DEFAULT now64(3), transform_version String
) ENGINE = ReplacingMergeTree(ingested_at)
ORDER BY (source, batch, record_type, platform, record_id);

CREATE TABLE IF NOT EXISTS v1_facts (
    platform LowCardinality(String), record_id String,
    kind Enum8('contract'=1, 'process'=2, 'award'=3, 'modification'=4),
    source String, batch String, raw_ref String, transform_version String,
    as_of Date, sign_date Nullable(Date), updated_date Nullable(DateTime64(3, 'UTC')),
    ingested_at DateTime64(3, 'UTC') DEFAULT now64(3),
    entity_key Nullable(String), provider_key Nullable(String),
    seat_code Nullable(String), execution_codes Array(String), mgn_version UInt16,
    reported_cop Nullable(Decimal(18,2)), initial_cop Nullable(Decimal(18,2)),
    additions_cop Nullable(Decimal(18,2)), current_cop Nullable(Decimal(18,2)),
    invoiced_cop Nullable(Decimal(18,2)), paid_cop Nullable(Decimal(18,2)),
    authorized_cop Nullable(Decimal(18,2)), legacy_signal Nullable(Bool),
    event_id Nullable(String), event_status Nullable(String), event_evidence_ref Nullable(String),
    CONSTRAINT identity_present CHECK platform != '' AND record_id != '',
    CONSTRAINT seat_shape CHECK isNull(seat_code) OR match(assumeNotNull(seat_code), '^[0-9]{5}$'),
    CONSTRAINT locations_shape CHECK arrayAll(x -> match(x, '^[0-9]{5}$'), execution_codes)
) ENGINE = ReplacingMergeTree(ingested_at)
ORDER BY (source, as_of, kind, platform, record_id);

-- Match only by a documented key. No identity joins by label or shared monetary value.
CREATE TABLE IF NOT EXISTS v1_links (
    source String, platform String, from_kind String, from_record_id String,
    to_kind String, to_record_id String, evidence_ref String, as_of Date,
    CONSTRAINT link_evidence CHECK evidence_ref != '' AND from_record_id != '' AND to_record_id != ''
) ENGINE = ReplacingMergeTree
ORDER BY (source, as_of, platform, from_kind, from_record_id, to_kind, to_record_id);

CREATE TABLE IF NOT EXISTS v1_parties (
    party_key String, role Enum8('entity'=1,'provider'=2), source String,
    as_of Date, identity_status String, evidence_ref String
) ENGINE = ReplacingMergeTree ORDER BY (source, as_of, role, party_key);

CREATE TABLE IF NOT EXISTS v1_territories (
    territory_code String, department_code String, mgn_version UInt16,
    name String, source String,
    CONSTRAINT divipola_shape CHECK match(territory_code, '^[0-9]{5}$') AND department_code = left(territory_code, 2)
) ENGINE = ReplacingMergeTree ORDER BY (mgn_version, territory_code);

CREATE TABLE IF NOT EXISTS v1_crosswalk (
    code_2018 String, code_2025 Nullable(String), evidence_ref String,
    boundary_verified Bool DEFAULT false
) ENGINE = ReplacingMergeTree ORDER BY (code_2018, evidence_ref);

CREATE TABLE IF NOT EXISTS v1_indicators (
    territory_code String, mgn_version UInt16, source String, indicator String,
    measurement_year UInt16, unit String, observed_value Nullable(Float64),
    coverage Enum8('missing'=1,'partial'=2,'complete'=3), as_of Date
) ENGINE = ReplacingMergeTree
ORDER BY (source, as_of, mgn_version, territory_code, measurement_year, indicator);

CREATE TABLE IF NOT EXISTS v1_coverage (
    source String, batch String, as_of Date, platform String, transform_version String,
    row_count UInt64, expected_count Nullable(UInt64), partial Bool, evidence_ref String
) ENGINE = ReplacingMergeTree ORDER BY (source, as_of, platform, batch);

-- No ARRAY JOIN on execution_codes. Compare one source and one as_of at a time.
CREATE VIEW IF NOT EXISTS v1_reconcile AS
SELECT source, as_of, platform, sign_date, count() AS records,
       count(reported_cop) AS known_amounts, sumOrNull(reported_cop) AS reported_total,
       sumOrNull(paid_cop) AS reported_paid
FROM v1_facts FINAL WHERE kind='contract'
GROUP BY source, as_of, platform, sign_date;
