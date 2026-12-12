-- Apply after 001_canonical. No permissions or changes to the legacy dashboard.
-- A department scope is independently attested, not inferred from a city name.
CREATE TABLE IF NOT EXISTS v1_territory_batches (
  source String, batch String, platform String, as_of Date, department_code String,
  basis Enum8('seat'=1,'execution'=2), period_from Date, period_to Date,
  state Enum8('complete'=1,'partial'=2,'error'=3),
  observed DateTime64(3,'UTC') DEFAULT now64(3),
  CONSTRAINT scope_shape CHECK match(department_code,'^[0-9]{2}$') AND period_from <= period_to
) ENGINE=ReplacingMergeTree(observed)
ORDER BY (source,as_of,department_code,basis,period_from,period_to,platform,batch);

-- No array expansion: only a single evidenced place can carry an entire contract.
CREATE VIEW IF NOT EXISTS v1_scope_audit AS
SELECT s.source AS source,s.as_of AS as_of,s.department_code AS department_code,
 s.basis AS basis,s.period_from AS period_from,s.period_to AS period_to,s.platform AS platform,s.batch AS batch,
 multiIf(s.state='error','error', s.state='complete' AND c.partial=0 AND c.evidence_ref!=''
   AND c.expected_count IS NOT NULL AND c.row_count=c.expected_count
   AND c.row_count=ifNull(f.received,0) AND ifNull(f.invalid,0)=0,'complete','partial') AS status,
 ifNull(f.received,0) AS received, ifNull(f.without_municipality,0) AS without_municipality
FROM (SELECT * FROM v1_territory_batches FINAL) AS s
LEFT JOIN (SELECT * FROM v1_coverage FINAL) AS c USING (source,as_of,platform,batch)
LEFT JOIN (
 SELECT x.source AS source,x.as_of AS as_of,x.platform AS platform,x.batch AS batch,
   x.department_code AS department_code,x.basis AS basis,x.period_from AS period_from,x.period_to AS period_to,
   count() AS received,
   countIf(isNull(t.sign_date) OR t.sign_date NOT BETWEEN x.period_from AND x.period_to
     OR t.transform_version!=x.transform_version
     OR (x.basis='seat' AND isNotNull(t.seat_code) AND left(t.seat_code,2)!=x.department_code)
     OR (x.basis='execution' AND (length(t.execution_codes)!=1 OR left(t.execution_codes[1],2)!=x.department_code))) AS invalid,
   countIf(x.basis='seat' AND (isNull(t.seat_code) OR t.mgn_version!=2025)) AS without_municipality
 FROM (SELECT b.*,v.transform_version AS transform_version FROM
   (SELECT * FROM v1_territory_batches FINAL) b
   INNER JOIN (SELECT * FROM v1_coverage FINAL) v USING(source,as_of,platform,batch)) AS x
 INNER JOIN (SELECT * FROM v1_facts FINAL WHERE kind='contract') AS t USING(source,as_of,platform,batch)
 GROUP BY x.source,x.as_of,x.platform,x.batch,x.department_code,x.basis,x.period_from,x.period_to
) AS f USING(source,as_of,platform,batch,department_code,basis,period_from,period_to);

CREATE TABLE IF NOT EXISTS v1_investigation_runs (
 source String, record_id String, as_of String, run_id UUID, step UInt8,
 status Enum8('queued'=1,'running'=2,'partial'=3,'complete'=4,'failed'=5,'limited'=6),
 calls UInt16, available Nullable(UInt32), error_code LowCardinality(String),
 created DateTime64(3,'UTC') DEFAULT now64(3)
) ENGINE=ReplacingMergeTree(created) ORDER BY(source,record_id,as_of,run_id,step);

-- Explicit projection only. No raw documents, names, NITs or request bodies.
CREATE TABLE IF NOT EXISTS v1_evidence_snapshots (
 source String, record_id String, as_of String, kind Enum8('profile'=1,'contract'=2),
 digest FixedString(64), observed_ms UInt64, expires_ms UInt64,
 contracts Nullable(UInt32), sanctions Nullable(UInt32), first_contract Nullable(Date),
 contracted Nullable(Decimal(18,2)), invoiced Nullable(Decimal(18,2)), paid Nullable(Decimal(18,2)),
 additions Nullable(Decimal(18,2)), process_date Nullable(Date), award_date Nullable(Date),
 amendment_date Nullable(Date),
 CONSTRAINT evidence_key CHECK (kind='profile' AND match(record_id,'^[a-f0-9]{64}$'))
   OR (kind='contract' AND match(record_id,'^secop_ii:CO1[.]PCCNTR[.][0-9]{1,15}$'))
) ENGINE=ReplacingMergeTree(observed_ms)
ORDER BY(source,record_id,as_of,kind,digest);
