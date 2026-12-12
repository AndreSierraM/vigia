export function key(name: string | null | undefined): string {
  return (name ?? "")
    .split("/")[0]
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const DEPARTMENTS: Record<string, string> = {
  ANTIOQUIA: "05",
  ATLANTICO: "08",
  BOLIVAR: "13",
  BOYACA: "15",
  CALDAS: "17",
  CAQUETA: "18",
  CAUCA: "19",
  CESAR: "20",
  CORDOBA: "23",
  CUNDINAMARCA: "25",
  CHOCO: "27",
  HUILA: "41",
  "LA GUAJIRA": "44",
  MAGDALENA: "47",
  META: "50",
  NARINO: "52",
  "NORTE DE SANTANDER": "54",
  QUINDIO: "63",
  RISARALDA: "66",
  SANTANDER: "68",
  SUCRE: "70",
  TOLIMA: "73",
  "VALLE DEL CAUCA": "76",
  ARAUCA: "81",
  CASANARE: "85",
  PUTUMAYO: "86",
  AMAZONAS: "91",
  GUAINIA: "94",
  GUAVIARE: "95",
  VAUPES: "97",
  VICHADA: "99",
};

export function departmentCode(name: string): string | undefined {
  return DEPARTMENTS[key(name)];
}
