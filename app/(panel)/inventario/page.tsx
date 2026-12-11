import type { Metadata } from "next";
import { InventoryView } from "@/components/inventario/inventory-view";
import { zones } from "@/lib/dashboard-data";
import { inventory } from "@/lib/inventory-data";

export const metadata: Metadata = { title: "Inventario" };

export default function InventarioPage() {
  return <InventoryView initialItems={inventory} zones={zones} />;
}
