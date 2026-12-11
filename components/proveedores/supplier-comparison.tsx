"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { TableFooter } from "@/components/ui/table-footer";
import {
  quotesByPrice,
  savingsPercent,
  type QuotedProduct,
} from "@/lib/suppliers-data";

const CARD =
  "rounded-lg border border-outline-variant/60 bg-surface-container-lowest shadow-sm";

const money = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
});

const HEADINGS = [
  "Producto",
  "Proveedor",
  "Precio unitario",
  "Entrega",
  "Calificación",
  "Evaluación",
];

/** Tabla de cotizaciones + panel con la mejor opción del producto elegido. */
export function SupplierComparison({
  products,
}: {
  products: QuotedProduct[];
}) {
  const [selectedId, setSelectedId] = useState(products[0]?.id);
  const selected = products.find((product) => product.id === selectedId);
  const total = products.reduce((sum, p) => sum + p.quotes.length, 0);

  return (
    <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className={`${CARD} overflow-hidden min-w-0`}>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-outline-variant/60 bg-surface-container-low">
              <tr>
                {HEADINGS.map((heading) => (
                  <th
                    key={heading}
                    scope="col"
                    className="px-4 py-3.5 text-label-md whitespace-nowrap text-on-surface-variant"
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/40">
              {products.flatMap((product) =>
                quotesByPrice(product).map((quote, index) => {
                  const best = index === 0;
                  return (
                    <tr
                      key={`${product.id}-${quote.supplier}`}
                      onClick={() => setSelectedId(product.id)}
                      className={`cursor-pointer transition-colors ${
                        best
                          ? "bg-success-container/30 hover:bg-success-container/50"
                          : "hover:bg-surface-container-low/60"
                      }`}
                    >
                      <td className="px-4 py-3.5">
                        {/* El botón hace la fila accesible por teclado */}
                        <button
                          type="button"
                          aria-pressed={product.id === selectedId}
                          title="Ver la mejor opción de este producto"
                          className={`text-left text-body-md ${
                            best
                              ? "font-medium text-on-surface"
                              : "text-on-surface-variant"
                          }`}
                        >
                          {product.name}
                        </button>
                      </td>
                      <td className="px-4 py-3.5 text-body-md text-on-surface">
                        {quote.supplier}
                      </td>
                      <td
                        className={`px-4 py-3.5 text-body-md whitespace-nowrap tabular-nums ${
                          best
                            ? "font-semibold text-on-surface"
                            : "text-on-surface-variant"
                        }`}
                      >
                        {money.format(quote.unitPriceMxn)} MXN
                      </td>
                      <td className="px-4 py-3.5 text-body-md whitespace-nowrap text-on-surface-variant tabular-nums">
                        {quote.deliveryHours} hrs
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-label-md tabular-nums ${
                            best ? "text-on-surface" : "text-on-surface-variant"
                          }`}
                        >
                          <Icon
                            name="star"
                            filled
                            className="text-[16px] text-warning"
                          />
                          <span className="sr-only">Calificación: </span>
                          {quote.rating.toFixed(1)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {best ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-success-container px-2.5 py-1 text-label-md text-on-success-container">
                            <Icon name="verified" className="text-[14px]" />
                            Recomendado
                          </span>
                        ) : (
                          <span className="text-body-sm text-outline">
                            Alternativa
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        </div>
        <TableFooter
          summary={`Mostrando ${total} de ${total} cotizaciones activas`}
        />
      </div>

      {selected ? <BestOption product={selected} /> : null}
    </div>
  );
}

function BestOption({ product }: { product: QuotedProduct }) {
  const quotes = quotesByPrice(product);
  const winner = quotes[0];
  const maxPrice = quotes[quotes.length - 1].unitPriceMxn;
  const savings = savingsPercent(product);

  return (
    <aside
      aria-live="polite"
      className={`${CARD} flex flex-col gap-5 p-6`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-title-md text-on-surface">
            Mejor opción por producto
          </h2>
          <p className="text-body-sm text-on-surface-variant">
            {product.name} ({product.presentation})
          </p>
        </div>
        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-success-container text-on-success-container">
          <Icon name="verified" />
        </span>
      </div>

      <div className="flex flex-col gap-2 rounded-md border border-success/30 bg-success-container/50 p-4">
        <span className="text-label-sm text-on-success-container uppercase">
          Proveedor ganador
        </span>
        <p className="text-title-md text-on-surface">{winner.supplier}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="text-body-sm text-on-surface-variant tabular-nums">
            {money.format(winner.unitPriceMxn)} MXN / {product.unit}
          </span>
          {savings > 0 ? (
            <span className="text-label-md whitespace-nowrap text-success">
              Ahorro {savings.toFixed(1)}%
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-label-lg text-on-surface">Comparativa de precios</h3>
        {quotes.map((quote, index) => {
          const best = index === 0;
          return (
            <div key={quote.supplier} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <span
                  className={`text-body-sm ${
                    best
                      ? "font-medium text-on-surface"
                      : "text-on-surface-variant"
                  }`}
                >
                  {quote.supplierShort}
                </span>
                <span
                  className={`text-label-md tabular-nums ${
                    best ? "text-success" : "text-on-surface-variant"
                  }`}
                >
                  {money.format(quote.unitPriceMxn)}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-container-low">
                <div
                  className={`h-full rounded-full ${
                    best ? "bg-success" : "bg-primary"
                  }`}
                  style={{
                    width: `${(quote.unitPriceMxn / maxPrice) * 100}%`,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <Button className="w-full">Generar orden de compra</Button>
    </aside>
  );
}
