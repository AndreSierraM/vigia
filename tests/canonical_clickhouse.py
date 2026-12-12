"""Optional embedded ClickHouse test (chdb 4.5.1). No server/network or existing DB."""
from pathlib import Path
from tempfile import TemporaryDirectory
from chdb import session


def main():
    ddl = (Path(__file__).resolve().parents[1] / "db/migrations/001_canonical.sql").read_text()
    with TemporaryDirectory() as directory:
        db = session.Session(directory)
        try:
            db.query("CREATE TABLE contracts (id String) ENGINE=Memory")
            db.query("INSERT INTO contracts VALUES ('untouched')")
            for _ in range(2):
                for statement in ddl.split(";"):
                    if statement.strip():
                        db.query(statement)
            # Two SECOP platforms, a new snapshot, null vs zero, late correction and a process.
            fixture = """INSERT INTO v1_facts
            (source, platform, record_id, kind, as_of, sign_date, ingested_at,
             execution_codes, reported_cop, paid_cop) VALUES
            ('test','secop_i','a','contract','2026-09-02','2026-08-21','2026-09-02 06:00:00',['27001','05001'],100.10,NULL),
            ('test','secop_i','a','contract','2026-09-02','2026-08-21','2026-09-02 07:00:00',['27001','05001'],120.10,NULL),
            ('test','secop_i','b','contract','2026-09-02','2026-08-21','2026-09-02 06:00:00',[],NULL,NULL),
            ('test','secop_ii','a','contract','2026-09-02','2026-08-21','2026-09-02 06:00:00',[],0,0),
            ('test','secop_i','a','process','2026-09-02','2026-08-21','2026-09-02 06:00:00',[],500,NULL),
            ('test','secop_i','a','contract','2026-09-03','2026-08-21','2026-09-03 06:00:00',[],155.15,0)"""
            for _ in range(2):
                db.query(fixture)
                result = str(db.query("""SELECT as_of,platform,sign_date,records,known_amounts,
                toInt64(reported_total * 100),toInt64(reported_paid * 100)
                FROM v1_reconcile ORDER BY as_of,platform""", "TabSeparated"))
                assert result.splitlines() == [
                    "2026-09-02\tsecop_i\t2026-08-21\t2\t1\t12010\t\\N",
                    "2026-09-02\tsecop_ii\t2026-08-21\t1\t1\t0\t0",
                    "2026-09-03\tsecop_i\t2026-08-21\t1\t1\t15515\t0",
                ], result
            assert str(db.query("SELECT id FROM contracts", "TabSeparated")).strip() == "untouched"
            print(result)
        finally:
            db.close()


if __name__ == "__main__":
    main()
