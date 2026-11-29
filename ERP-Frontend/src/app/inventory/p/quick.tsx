"use client";

import { QuickActionsButton } from "@/components/admin/quick-actions";
import { goTo } from "./menu-config";

const ACTIONS: { label: string; mark: string; href: string }[] = [
  { label: "Stock", mark: "S", href: goTo("stock") },
  { label: "Purchases", mark: "+", href: goTo("purchases", "orders") },
  { label: "Quotations", mark: "Q", href: goTo("purchases", "rfqs") },
  { label: "Goods receipt", mark: "✓", href: goTo("goods-receipt") },
  { label: "Asset allocation", mark: "A", href: goTo("allocation") },
  { label: "Maintenance", mark: "M", href: goTo("maintenance") },
  { label: "School store", mark: "₹", href: goTo("school-store") },
  { label: "Suppliers", mark: "V", href: goTo("suppliers") },
];
/** The top bar quick actions. */
export const StoreQuickActionsButton = () => <QuickActionsButton portal="inventory" actions={ACTIONS} />;
