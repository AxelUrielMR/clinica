/**
 * Datos de ejemplo de cotizaciones de proveedores. La opción recomendada
 * y el ahorro no se guardan: se calculan a partir de los precios.
 */

export type Quote = {
  supplier: string;
  /** Nombre corto para espacios reducidos, p. ej. la gráfica de precios */
  supplierShort: string;
  unitPriceMxn: number;
  deliveryHours: number;
  rating: number;
};

export type QuotedProduct = {
  id: string;
  name: string;
  /** Presentación cotizada, p. ej. "caja c/50" */
  presentation: string;
  /** Unidad de compra, p. ej. "caja" */
  unit: string;
  quotes: Quote[];
};

export const quotedProducts: QuotedProduct[] = [
  {
    id: "guantes-esteriles-7-5",
    name: "Guantes estériles N.º 7.5",
    presentation: "caja c/50",
    unit: "caja",
    quotes: [
      {
        supplier: "MedSupply México",
        supplierShort: "MedSupply México",
        unitPriceMxn: 145,
        deliveryHours: 24,
        rating: 4.9,
      },
      {
        supplier: "Distribuidora Salud Norte",
        supplierShort: "Salud Norte",
        unitPriceMxn: 162.5,
        deliveryHours: 48,
        rating: 4.5,
      },
      {
        supplier: "Insumos Clínicos del Valle",
        supplierShort: "Clínicos del Valle",
        unitPriceMxn: 178,
        deliveryHours: 72,
        rating: 4.2,
      },
    ],
  },
  {
    id: "cateter-intravenoso-20g",
    name: "Catéter intravenoso 20G",
    presentation: "pieza",
    unit: "pieza",
    quotes: [
      {
        supplier: "Becton Distribuciones",
        supplierShort: "Becton",
        unitPriceMxn: 18.4,
        deliveryHours: 24,
        rating: 4.8,
      },
      {
        supplier: "MedSupply México",
        supplierShort: "MedSupply México",
        unitPriceMxn: 21.9,
        deliveryHours: 24,
        rating: 4.7,
      },
    ],
  },
];

/** Cotizaciones de un producto, de la más barata a la más cara. */
export function quotesByPrice(product: QuotedProduct) {
  return [...product.quotes].sort((a, b) => a.unitPriceMxn - b.unitPriceMxn);
}

/** Ahorro (%) de la cotización más barata frente a la más cara. */
export function savingsPercent(product: QuotedProduct) {
  const prices = product.quotes.map((quote) => quote.unitPriceMxn);
  const max = Math.max(...prices);
  return max === 0 ? 0 : ((max - Math.min(...prices)) / max) * 100;
}
