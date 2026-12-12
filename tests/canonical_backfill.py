"""Local dry run of canonical backfill, deliberately no remote client or database arguments.

Usage: python3 tests/canonical_backfill.py <contracts.jsonl> <snapshot YYYY-MM-DD>
Optional: chdb 4.5.1. Input is a trusted, local SECOP snapshot. No raw data is emitted.
"""
from collections import defaultdict
from datetime import date
from decimal import Decimal
from hashlib import sha256
import json
from pathlib import Path
import re
import sys
from tempfile import TemporaryDirectory

from chdb import session


def amount(raw):
    if raw is None or raw == "nan":
        return None
    n = Decimal(str(raw))
    if not n.is_finite() or abs(n) >= 10**16 or n != n.quantize(Decimal("0.01")):
        raise ValueError("Not an exact Decimal(18,2)")
    return n


def dry_run(snapshot, as_of):
    cut = date.fromisoformat(as_of).isoformat()
    expected = defaultdict(list)
    seen = set()
    values = []
    digest = sha256()
    with snapshot.open(encoding="utf8") as f:
        for line in f:
            row = json.loads(line, parse_float=Decimal)
            platform = row["platform"]
            key = row["id"]
            if platform not in ("secop_i", "secop_ii") or not key.startswith(platform + ":"):
                raise ValueError("Unexpected platform/key")
            record = key[len(platform) + 1:]
            if not re.fullmatch(r"[a-zA-Z0-9.\-_/]{1,120}", record) or key in seen:
                raise ValueError("Invalid or duplicate source key; reconcile first")
            seen.add(key)
            signed = date.fromisoformat(row["sign_date"]).isoformat() if row["sign_date"] else None
            if signed and signed > cut:
                raise ValueError("Contract signed after snapshot")
            n = amount(row.get("value"))
            expected[platform, signed].append(n)
            # The legacy exporter filled missing additions with 0; do not carry that ambiguity forward.
            # Do not map reported to initial, current, paid or authorized, or seat to execution.
            ref = sha256(json.dumps([key, signed, str(n)], separators=(",", ":")).encode()).hexdigest()
            digest.update(bytes.fromhex(ref))
            signed_sql = f"'{signed}'" if signed else "NULL"
            value_sql = f"'{n:.2f}'" if n is not None else "NULL"
            values.append(f"('secop-pilot','{platform}','{record}','contract','{cut}',"
                          f"{signed_sql},{value_sql},'sha256:{ref}','dry-run-v1')")
    if not values:
        raise ValueError("Empty snapshot")
    ddl = (Path(__file__).resolve().parents[1] / "db/migrations/001_canonical.sql").read_text()
    with TemporaryDirectory() as directory:
        db = session.Session(directory)
        try:
            for stmt in ddl.split(";"):
                if stmt.strip():
                    db.query(stmt)
            for _ in range(2):
                for i in range(0, len(values), 300):
                    db.query("INSERT INTO v1_facts (source,platform,record_id,kind,as_of,sign_date,"
                             "reported_cop,raw_ref,transform_version) VALUES " + ",".join(values[i:i+300]))
                rows = str(db.query("""SELECT platform,sign_date,records,known_amounts,
                  toString(reported_total) AS amount,reported_paid FROM v1_reconcile""", "JSONEachRow"))
                actual = [json.loads(line) for line in rows.splitlines()]
                if len(actual) != len(expected):
                    raise ValueError("Reconciliation group count mismatch")
                for row in actual:
                    ns = expected[row["platform"], row["sign_date"]]
                    known = [x for x in ns if x is not None]
                    total = Decimal(row["amount"]) if row["amount"] is not None else None
                    if (int(row["records"]), int(row["known_amounts"]), total, row["reported_paid"]) != (
                            len(ns), len(known), sum(known) if known else None, None):
                        raise ValueError("Reconciliation mismatch")
        finally:
            db.close()
    platforms = {}
    for platform in sorted({k[0] for k in expected}):
        ns = [n for (p, _), group in expected.items() if p == platform for n in group]
        known = [n for n in ns if n is not None]
        platforms[platform] = {
            "records": len(ns), "known": len(known), "zero": known.count(0),
            "reportedCOP": str(sum(known)) if known else None,
        }
    print(json.dumps({"asOf": cut, "groupsCheckedTwice": len(expected), "records": len(seen),
                      "projectionSha256": digest.hexdigest(), "platforms": platforms}))


if __name__ == "__main__":
    dry_run(Path(sys.argv[1]), sys.argv[2])
