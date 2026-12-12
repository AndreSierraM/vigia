"""Disposable chDB comparison, never a client connection. Run from the project root."""
import json
import math
from pathlib import Path
import resource
import subprocess
from tempfile import TemporaryDirectory

import chdb
from chdb import session

ROOT = Path(__file__).resolve().parents[1]
SAMPLES = 30
FIELDS = """concat(platform,':',record_id) AS id,entity_key,provider_key,
toString(reported_cop) AS amount,toString(sign_date) AS date,toString(as_of) AS cut"""
# Exact baseline 0fa4ade before the batch isolation change. Compare on *one* batch.
OLD = {
    "seed": f"""SELECT {FIELDS} FROM v1_facts FINAL WHERE source='croma-secop' AND kind='contract'
        AND platform={{platform:String}} AND record_id={{record:String}}
        ORDER BY as_of DESC LIMIT 1 SETTINGS max_execution_time=3,max_rows_to_read=2000000""",
    "neighbors": f"""SELECT {FIELDS} FROM v1_facts FINAL WHERE source='croma-secop'
        AND kind='contract' AND as_of={{cut:Date}}
        AND (({{entity:String}}!='' AND entity_key={{entity:String}}) OR ({{provider:String}}!='' AND provider_key={{provider:String}}))
        AND NOT (platform={{platform:String}} AND record_id={{record:String}})
        ORDER BY sign_date DESC,platform,record_id LIMIT 24 SETTINGS max_execution_time=3,max_rows_to_read=2000000""",
}
NEW = json.loads(subprocess.check_output([
    'node', '--import', 'tsx', '--input-type=module', '-e',
    """import { graphSeedSql as seed,graphNeighborsSql as neighbors } from './src/lib/contract-network-query.ts';
    console.log(JSON.stringify({seed,neighbors}))"""], cwd=ROOT))
PARAMS = {'platform:String':'secop_ii', 'record:String':'CO1.PCCNTR.1', 'batch:String':'batch-one',
          'cut:Date':'2026-12-12', 'entity:String':'e1', 'provider:String':'p1'}


def bind(sql):
    for k, v in PARAMS.items():
        sql = sql.replace('{' + k + '}', "'" + v + "'")
    assert '{' not in sql
    return sql


def rowset(result):
    return [json.loads(x) for x in str(result).splitlines()]


def report(values):
    values = sorted(values)
    return [round(values[math.ceil(p * len(values)) - 1], 3) for p in (.5, .95)]


def measure(db):
    for name in ('seed', 'neighbors'):
        observations = {}
        for label, query in [('before', OLD[name]), ('after', NEW[name])]:
            sql = bind(query)
            print(label, name, db.query("EXPLAIN indexes=1 " + sql.replace(",max_result_rows=26",""), "TabSeparatedRaw"))
            for mode in ['cold', 'hot']:
                observations[label, mode] = []
        # Alternate order to limit scheduling bias. No OS or cloud cache claims.
        for i in range(SAMPLES):
            pair = [('before', OLD[name]), ('after', NEW[name])]
            if i % 2:
                pair.reverse()
            for label, query in pair:
                sql = bind(query)
                for cache in ('MARK', 'UNCOMPRESSED', 'QUERY CONDITION'):
                    db.query("SYSTEM DROP " + cache + " CACHE")
                for mode in ['cold', 'hot']:
                    result = db.query(sql, "JSONEachRow")
                    rows = rowset(result)
                    assert len(rows) == (1 if name == 'seed' else (24 if label == 'before' else 25))
                    assert len({r['id'] for r in rows}) == len(rows)
                    if label == 'after':
                        assert all(r.pop('batch') == 'batch-one' for r in rows)
                    if i == 0 and label == 'before' and mode == 'cold':
                        expected = rows
                    assert rows[:24] == expected
                    observations[label, mode].append((result.elapsed()*1000, result.rows_read(),
                                                       result.bytes_read(), result.storage_rows_read(),
                                                       result.storage_bytes_read(), len(result.bytes())))
        for key, metrics in observations.items():
            print(name, *key, json.dumps(dict(zip(('ms', 'read_rows', 'read_bytes', 'storage_rows', 'storage_bytes', 'response_bytes'),
                                                   [report(col) for col in zip(*metrics)]))))


def gate(db):
    print("chDB", chdb.__version__, "ClickHouse", db.query("select version()"), "samples/pair", SAMPLES)
    db.query('SET max_threads=2, use_query_cache=0')
    ddl = (ROOT/'db/migrations/001_canonical.sql').read_text()
    db.query('CREATE TABLE IF NOT EXISTS v1_facts ' + ddl.split('CREATE TABLE IF NOT EXISTS v1_facts ')[1].split(';')[0])
    db.query("""INSERT INTO v1_facts (platform,record_id,kind,source,batch,as_of,sign_date,entity_key,provider_key,reported_cop)
        SELECT 'secop_ii',concat('CO1.PCCNTR.', toString(number+1)),'contract','croma-secop','batch-one',
               toDate('2026-12-12'),toDate('2026-11-01')+toInt32(number%30),
               concat('e',toString(1+number%2000)), concat('p',toString(1+number%3000)),
               toDecimal64(number+1,2) FROM numbers(131072)""")
    measure(db)
    # Replay and same-day competing observations with a more recent signing date.
    db.query("""INSERT INTO v1_facts (platform,record_id,kind,source,batch,as_of,sign_date,entity_key,provider_key)
        SELECT 'secop_ii','CO1.PCCNTR.999999','contract','croma-secop','batch-two',
            toDate('2026-12-12'),toDate('2026-12-10'),'e1','p1' FROM numbers(2)""")
    assert rowset(db.query(bind(OLD['neighbors']), 'JSONEachRow'))[0]['id'].endswith('.999999')
    rows = rowset(db.query(bind(NEW['neighbors']), 'JSONEachRow'))
    assert len(rows) == 25 and all(row['batch'] == 'batch-one' for row in rows)
    print("PASS: reject foreign batch; process maxrss (OS units)", resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    print("system.query_log available:", str(db.query("EXISTS TABLE system.query_log")).strip())


if __name__ == '__main__':
    with TemporaryDirectory() as work:
        s = session.Session(work)
        try:
            gate(s)
        finally:
            s.close()
