"use client";

import { QuickActionsButton } from "@/components/admin/quick-actions";
import { goTo } from "./menu-config";

const ACTIONS: { label: string; mark: string; href: string }[] = [
  { label: "Issue books", mark: "→", href: goTo("issue") },
  { label: "Return and renew", mark: "←", href: goTo("returns") },
  { label: "Books and accession", mark: "+", href: goTo("books") },
  { label: "Members", mark: "M", href: goTo("members") },
  { label: "Fines", mark: "₹", href: goTo("fines") },
  { label: "Barcodes", mark: "■", href: goTo("barcodes") },
  { label: "Library reports", mark: "≡", href: goTo("reports") },
];
/** The top bar quick actions. */
export const LibraryQuickActionsButton = () => <QuickActionsButton portal="library" actions={ACTIONS} />;
