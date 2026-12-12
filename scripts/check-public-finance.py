"""Read-only reproduction of a historical public sample. No credentials, file writes or raw logs."""
import argparse
import hashlib
import json
import os
import re
from datetime import date
from decimal import Decimal
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import build_opener, HTTPRedirectHandler, Request


PILOT = ["10236930", "9851042", "10248403", "10216115", "9778454"]
CONTROLS = ["6232610", "6783653"]
PREFIX = "CO1.PCCNTR."
SNAPSHOT = Path(__file__).resolve().parents[1] / "src/lib/public-financial-capture.json"


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def query(dataset, contract, payment, columns):
    def ids(values):
        return ",".join(f"'{PREFIX}{i}'" for i in values)

    fields = [contract, payment, "estado", "valor_total", "valor_neto", "valor_a_pagar", *columns]
    where = f"{contract} in ({ids(PILOT)}) OR ({contract} in ({ids(CONTROLS)}) AND {payment}=3)"
    params = urlencode({"$select": ",".join(fields), "$where": where, "$limit": 101})
    request = Request(f"https://www.datos.gov.co/resource/{dataset}.json?{params}",
                      headers={"Accept": "application/json"})
    with build_opener(NoRedirect).open(request, timeout=20) as response:
        if response.status != 200:
            raise ValueError()
        rows = json.loads(response.read(256 * 1024))
    if not isinstance(rows, list) or len(rows) >= 101:
        raise ValueError()
    out = {}
    for row in rows:
        key = (row[contract], row[payment])
        if set(row) - set(fields) or key in out:
            raise ValueError()
        out[key] = row
    return out


def amount(value):
    if not re.fullmatch(r"[0-9]{1,16}(?:\.[0-9]{1,2})?", value):
        raise ValueError()
    return format(Decimal(value), ".2f")


def check():
    bills = query("ibyt-yi2f", "id_contrato", "id_pago", ["fecha_factura", "pago_confirmado"])
    plan = query("uymx-8p3j", "id_del_contrato", "id_de_pago",
                 ["fecha_real_de_pago", "valor_total_de_la_factura", "valor_neto_de_la_factura", "fecha_de_emision"])
    controls = {(PREFIX + c, "3") for c in CONTROLS}
    # Any new, missing, conflicting or duplicated observation needs review. Never refresh silently.
    if set(bills) != controls or set(plan) != controls:
        return False

    def observation(c):
        contract = PREFIX + c
        key = (contract, "3")
        invoice, payment = bills[key], plan[key]
        public_id = "secop_ii:" + contract
        digest = hashlib.sha256((public_id + ":3").encode()).hexdigest()[:24]
        return {
            "contractId": public_id, "invoiceRows": 1, "planRows": 1, "ref": "fin-" + digest,
            "invoiceStatus": invoice["estado"], "planStatus": payment["estado"],
            "confirmed": invoice["pago_confirmado"],
            "invoiceDate": date.fromisoformat(invoice["fecha_factura"][:10]).isoformat(),
            "reportedPaymentDate": date.fromisoformat(payment["fecha_real_de_pago"][:10]).isoformat(),
            "invoiceTotal": amount(invoice["valor_total"]), "invoiceNet": amount(invoice["valor_neto"]),
            "planInvoiceTotal": amount(payment["valor_total_de_la_factura"]),
            "amountDue": amount(invoice["valor_a_pagar"]), "planAmountDue": amount(payment["valor_a_pagar"]),
        }

    archive = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    pilot = [{"contractId": "secop_ii:" + PREFIX + c, "invoiceRows": 0, "planRows": 0} for c in PILOT]
    return archive["pilot"] == pilot and archive["controls"] == [observation(c) for c in CONTROLS]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--verify-public", action="store_true", help="Dos GET acotados a datos.gov.co")
    if not parser.parse_args().verify_public:
        print("Sin red. Para comprobar 5 contratos y 2 referencias externas: --verify-public")
    elif os.getenv("VERCEL"):
        raise SystemExit("Solo disponible desde el puesto local de análisis.")
    else:
        try:
            same = check()
        except Exception:
            raise SystemExit("Sin verificación: fuente inaccesible, ambigua o incompleta.") from None
        if not same:
            raise SystemExit("Cambio de cobertura o contenido: revisar sin sustituir el corte.")
        print("Coincide la proyección: 5 expedientes sin desglose, 2 referencias en ambas vistas. Sin prueba bancaria.")
