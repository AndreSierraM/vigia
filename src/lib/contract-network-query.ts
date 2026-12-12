// Public graph reads project only canonical keys and amounts. Financial
// evidence at a timestamp is not joined to these day-level facts by date.
const columns = "concat(platform,':',record_id) AS id,entity_key,provider_key,toString(reported_cop) AS amount,toString(sign_date) AS date,toString(as_of) AS cut,batch";
const settings = "SETTINGS max_execution_time=3,max_rows_to_read=2000000,max_result_rows=26";
const scope = "source='croma-secop' AND kind='contract' AND as_of={cut:Date} AND batch={batch:String}";
const neighbors = "AND NOT (platform={platform:String} AND record_id={record:String})";
const order = "ORDER BY date DESC NULLS LAST,id";

export const graphSeedSql = `SELECT ${columns} FROM v1_facts FINAL
 WHERE source='croma-secop' AND kind='contract' AND platform={platform:String} AND record_id={record:String}
 ORDER BY as_of DESC LIMIT 1 ${settings}`;

// One read for both ways of reaching the same canonical fact. A 25th row
// proves truncation but never enters the public graph (limit of 24).
export const graphNeighborsSql = `SELECT ${columns} FROM v1_facts FINAL WHERE ${scope}
 AND (({entity:String}!='' AND entity_key={entity:String}) OR ({provider:String}!='' AND provider_key={provider:String}))
 ${neighbors} ${order} LIMIT 25 ${settings}`;
