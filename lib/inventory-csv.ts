import { CATEGORIAS, type Categoria, type ProductoEntrada } from "./inventario-formato";

type ZonaCsv = { slug: string; nombre: string; nombre_corto: string };

/**
 * Importación de inventario desde CSV. La primera fila son los encabezados;
 * se aceptan en cualquier orden, con o sin acentos, separados por coma o
 * punto y coma. Solo "nombre" (o "producto") es obligatorio; si no hay
 * columna de categoría, se deduce del nombre con `guessCategory`.
 */

type Field =
  | "code"
  | "name"
  | "category"
  | "stock"
  | "minimum"
  | "unit"
  | "zone"
  | "cost"
  | "price";

const HEADERS: Record<Field, string[]> = {
  code: ["codigo", "clave", "sku"],
  name: ["nombre", "producto", "descripcion"],
  category: ["categoria", "tipo"],
  stock: ["stock", "cantidad", "existencia", "existencias", "stock actual"],
  minimum: ["minimo", "stock minimo"],
  unit: ["unidad"],
  zone: ["zona", "zona asignada"],
  cost: ["costo", "costo de compra", "costo compra", "precio de compra"],
  price: ["precio", "precio de venta", "precio venta", "costo de venta"],
};

/** Encabezados de la plantilla, en el orden recomendado. */
export const CSV_TEMPLATE_HEADERS =
  "codigo,nombre,categoria,cantidad,minimo,unidad,zona,costo de compra,precio de venta";

export type CsvImport = {
  items: ProductoEntrada[];
  /** Filas descartadas por no traer nombre o una categoría válida */
  skipped: number;
  /** Productos cuya categoría se dedujo del nombre (el CSV no la traía) */
  guessed: number;
  /** Mensaje cuando el archivo no se puede leer */
  error?: string;
};

/** minúsculas, sin acentos ni espacios sobrantes */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[_\s]+/g, " ")
    .trim();
}

/** Excel guarda CSV en UTF-8 o en Windows-1252 según la opción elegida. */
export function decodeCsv(buffer: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1252").decode(buffer);
  }
}

function parseRows(text: string): string[][] {
  const clean = text.replace(/^﻿/, "");
  const firstLine = clean.split(/\r?\n/, 1)[0];
  const delimiter =
    firstLine.split(";").length > firstLine.split(",").length ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];
    if (quoted) {
      if (char === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && clean[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  row.push(cell);
  rows.push(row);
  return rows.filter((cells) => cells.some((value) => value.trim() !== ""));
}

function parseCategory(value: string): Categoria | null {
  const text = normalize(value);
  if (text.includes("controlad")) return "Medicamento controlado";
  if (text.includes("medic")) return "Medicamento";
  if (text.includes("material")) return "Material";
  return CATEGORIAS.find((c) => normalize(c) === text) ?? null;
}

/** Estupefacientes y psicotrópicos que la clínica maneja bajo control. */
const CONTROLLED = [
  "fentanilo",
  "buprenorfina",
  "diazepam",
  "midazolam",
  "nalbufina",
  "efedrina",
];

/** Inicios de nombre que identifican material, curación y antisépticos. */
const MATERIAL = [
  "aguja", "agua oxig", "alcohol", "algodon", "bisturi", "bola", "bolsa",
  "botas", "bote", "cabestrillo", "camara", "campos", "canula", "careta",
  "cateter", "cinta", "cistoflog", "collarin", "compresa", "cpap", "cromico",
  "cubreboca", "disquimn", "drenovac", "electrodos", "equipo", "espinal",
  "estericide", "formol", "gasa", "gel antibacterial", "gelfuam", "guante",
  "guata", "hisodine", "jabon", "jackson", "jeringa", "krit", "lapiz",
  "llave", "malla", "mascarilla", "mertodol", "microdacyn", "microgotero",
  "normogotero", "nylon", "panal", "pantunflas", "parche electro", "penrose",
  "pinza", "poliyodine", "ppl", "punta", "punzocat", "rastrillo", "seda",
  "sonda", "spongstan", "sutupack", "tegaderm", "tela", "tintura", "tiras",
  "transferm", "tubo", "venda", "vicryl", "whitacre",
];

/**
 * Categoría probable según el nombre. Lo que no se reconoce como material
 * ni como controlado se toma por medicamento: conviene revisarlo, porque
 * la categoría decide si el producto lleva IVA.
 */
export function guessCategory(name: string): Categoria {
  const text = normalize(name);
  if (CONTROLLED.some((drug) => text.startsWith(drug))) {
    return "Medicamento controlado";
  }
  return MATERIAL.some((prefix) => text.startsWith(prefix))
    ? "Material"
    : "Medicamento";
}

/** "1,250.50", "$45" o "12" → número; vacío o inválido → undefined */
function parseNumber(value: string) {
  const text = value.replace(/[$\s]/g, "").replace(/,(?=\d{3}(\D|$))/g, "");
  if (text === "") return undefined;
  const number = Number(text.replace(",", "."));
  return Number.isFinite(number) && number >= 0 ? number : undefined;
}

export function parseInventoryCsv(text: string, zones: ZonaCsv[]): CsvImport {
  const [header, ...rows] = parseRows(text);
  if (!header) {
    return { items: [], skipped: 0, guessed: 0, error: "El archivo está vacío." };
  }

  const names = header.map(normalize);
  const column = {} as Record<Field, number>;
  for (const field of Object.keys(HEADERS) as Field[]) {
    column[field] = names.findIndex((name) => HEADERS[field].includes(name));
  }
  if (column.name === -1) {
    return {
      items: [],
      skipped: 0,
      guessed: 0,
      error: 'El CSV necesita una columna "nombre" o "producto".',
    };
  }
  const hasCategory = column.category !== -1;

  const zoneSlug = new Map<string, string>();
  for (const zone of zones) {
    for (const key of [zone.slug, zone.nombre, zone.nombre_corto]) {
      zoneSlug.set(normalize(key.replace(/-/g, " ")), zone.slug);
    }
  }

  const items: ProductoEntrada[] = [];
  let skipped = 0;
  for (const cells of rows) {
    const get = (field: Field) =>
      column[field] === -1 ? "" : (cells[column[field]] ?? "").trim();
    const name = get("name");
    const category = hasCategory
      ? parseCategory(get("category"))
      : guessCategory(name);
    if (!name || !category) {
      skipped++;
      continue;
    }
    items.push({
      codigo: get("code"),
      nombre: name,
      categoria: category,
      // Existencias y mínimos se cuentan en unidades enteras
      existencia: Math.round(parseNumber(get("stock")) ?? 0),
      minimo: Math.round(parseNumber(get("minimum")) ?? 0),
      unidad: get("unit") || "pzas",
      zona_slug: zoneSlug.get(normalize(get("zone").replace(/-/g, " "))) ?? null,
      costo: parseNumber(get("cost")) ?? null,
      precio: parseNumber(get("price")) ?? null,
    });
  }
  return { items, skipped, guessed: hasCategory ? 0 : items.length };
}
