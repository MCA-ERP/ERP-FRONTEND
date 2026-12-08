"use client";

import { useRouter } from "next/navigation";
import type { ButtonHTMLAttributes, MouseEvent } from "react";

/**
 * A sidebar item that opens a page without the browser showing its web address at the bottom of the window.
 * It is a button rather than a link for that reason, but behaves like one: Ctrl, Shift or the middle button opens a
 * new tab, and screen readers announce it as a link.
 */
export function SideLink({ href, onClick, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { href: string }) {
  const router = useRouter();
  const newTab = () => window.open(href, "_blank", "noopener");
  return (
    <button
      type="button"
      role="link"
      {...rest}
      className={`w-full cursor-pointer text-left ${className}`}
      onMouseEnter={() => router.prefetch(href)}
      onAuxClick={(e: MouseEvent<HTMLButtonElement>) => { if (e.button === 1) newTab(); }}
      onClick={(e: MouseEvent<HTMLButtonElement>) => {
        onClick?.(e);
        if (e.defaultPrevented) return;
        if (e.ctrlKey || e.metaKey || e.shiftKey) newTab();
        else router.push(href);
      }}
    />
  );
}
