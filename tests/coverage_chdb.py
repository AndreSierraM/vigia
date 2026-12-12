"""Local-only aggregate smoke. python3 tests/coverage_chdb.py [trusted-contracts.jsonl]."""
from collections import defaultdict
from decimal import Decimal
from pathlib import Path
import json
import sys
from tempfile import TemporaryDirectory
from chdb import session

root = Path(__file__).resolve().parents[1]


def smoke(db, snapshot=None):
    for _ in range(2):
        for p in sorted((root / 'db/migrations').glob('00[12]*.sql')):
            for q in p.read_text().split(';'):
                if q.strip():
                    db.query(q)

    sql = (root / 'src/lib/territorial-coverage.ts').read_text().split("export const coverageSQL = `")[1].split("`;")[0]
    for var, value in {'from:Date': '2026-08-10', 'to:Date': '2026-12-12', 'basis:String': 'seat',
                       'event:String': '', 'category:String': '', 'department:String': '', 'asOf:Date': '2026-12-12'}.items():
        sql = sql.replace('{' + var + '}', "'" + value + "'")

    # Never persist names, object, address or identifiers. Use a disposable local row index.
    data = defaultdict(list)
    if snapshot:
        with Path(snapshot).open() as f:
            for i, line in enumerate(f):
                v = json.loads(line, parse_float=Decimal)
                assert v['platform'] in ('secop_i','secop_ii') and v['entity_department'] == 'Chocó'
                assert '2026-08-10' <= v['sign_date'] <= '2026-12-12'
                data['27',v['platform']].append((str(i),v['sign_date'],str(Decimal(v['value'])),[]))
    else:
        data['27','secop_i'].append(('A','2026-08-12','110.23',['05001','27001']))
        data['27','secop_ii'].append(('B','2026-08-12','10.02',['27001']))
        data['05','secop_i'].append(('C','2026-08-12','99.12',['05001']))
        data['05','secop_ii'].append(('D','2026-08-12',None,['05001']))

    def write(table, rows):
        db.query("INSERT INTO " + table + " FORMAT JSONEachRow\n" + "\n".join(json.dumps(r) for r in rows))

    for _ in range(2):
        for (dept, platform), items in data.items():
            shared = dict(source='croma-secop', batch='smoke-' + dept, as_of='2026-12-12', platform=platform)
            f = [dict(**shared, kind='contract', record_id=i, sign_date=d, reported_cop=n,
                      execution_codes=e, transform_version='v1', mgn_version=2025) for i,d,n,e in items]
            for k in range(0,len(f),250):
                write('v1_facts',f[k:k+250])
            write('v1_coverage',[dict(**shared, transform_version='v1', evidence_ref='local',
                                     row_count=len(items), expected_count=len(items), partial=False)])
            for basis in ['seat'] if snapshot else ['seat','execution']:
                write('v1_territory_batches',[dict(**shared, department_code=dept, basis=basis,
                     state='complete', period_from='2026-08-10',period_to='2026-12-12')])

    def query(q):
        return [json.loads(s) for s in str(db.query(q,'JSONEachRow')).splitlines()]

    summary = query(sql)
    print('Seat by department:', summary)
    assert all(r['state']=='complete' for r in summary)
    if snapshot:
        assert len(summary)==1 and int(summary[0]['records']) == 1480
        assert Decimal(summary[0]['amount']) == Decimal('201512766531.67')
        by_source = query("SELECT platform,count() n,toString(sum(reported_cop)) amount FROM v1_facts FINAL GROUP BY platform")
        print('Reconciliation:', by_source)
        assert {r['platform']:int(r['n']) for r in by_source} == {'secop_i':383, 'secop_ii':1097}
    else:
        assert len(summary)==2 and summary[0]['amount'] is None
        assert Decimal(summary[1]['amount'])==Decimal('120.25')
        execution = query(sql.replace("basis='seat'","basis='execution'"))
        assert execution[0]['state']=='complete' and execution[1]['state']=='partial'
        assert execution[1]['records'] is None or int(execution[1]['records']) <= 1
        print('Multi-location without allocation:',execution[1]['state'])
        item = dict(source='croma-secop', record_id='secop_ii:CO1.PCCNTR.1',
                    as_of='2026-12-12T00:00:00Z',kind='contract',digest='a'*64,observed_ms=1,expires_ms=2,
                    contracts=2,paid='0.00')
        for _ in range(2):
            write('v1_evidence_snapshots',[item])
        retained = query("SELECT contracts,toString(paid) AS paid,invoiced FROM v1_evidence_snapshots FINAL")
        assert len(retained)==1 and retained[0]['invoiced'] is None and Decimal(retained[0]['paid'])==0
        print('Persisted replay:',retained)
        reader = (root/'src/lib/investigations.ts').read_text().split('rows<EvidenceRow>(`')[1].split('`')[0]
        for var,val in {'id:String':"'secop_ii:CO1.PCCNTR.1'",'asOf:String':"''",'kind:String':"'contract'",
                        'after:UInt64':'0'}.items():
            reader = reader.replace('{' + var + '}', val)
        readback = query(reader)
        assert len(readback)==1 and Decimal(readback[0]['paid'])==0 and readback[0]['invoiced'] is None
        assert query(reader.replace('expires_ms>0','expires_ms>2'))==[]
        print('Read-only projection and expiration OK')


if __name__ == '__main__':
    with TemporaryDirectory() as tmp:
        ch = session.Session(tmp)
        try:
            smoke(ch, sys.argv[1] if len(sys.argv)>1 else None)
        finally:
            ch.close()
