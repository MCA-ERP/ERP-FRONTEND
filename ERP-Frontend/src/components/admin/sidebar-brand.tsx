"use client";

import { useEffect } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

/** Shows the school's logo as the browser tab icon while its portal is open. */
function useSchoolFavicon(logo: string | null | undefined) {
  useEffect(() => {
    if (!logo) return;
    const links = [...document.querySelectorAll<HTMLLinkElement>("link[rel~='icon']")];
    if (!links.length) {
      const el = document.createElement("link");
      el.rel = "icon"; el.href = logo; document.head.appendChild(el);
      return () => el.remove();
    }
    const before = links.map((el) => [el, el.getAttribute("href"), el.getAttribute("type")] as const);
    links.forEach((el) => { el.removeAttribute("type"); el.href = logo; });
    // put the platform icon back after sign-out
    return () => before.forEach(([el, href, type]) => { if (href) el.setAttribute("href", href); if (type) el.setAttribute("type", type); });
  }, [logo]);
}

/** The top of a portal's sidebar: the school's logo in the middle (My Class Assist's until one is added) and the slim toggle. */
export function SidebarBrand({ logo, name, slim, onToggle }: { logo?: string | null; name: string; slim: boolean; onToggle: () => void }) {
  useSchoolFavicon(logo);
  const toggle = slim ? "Open sidebar" : "Close sidebar";
  return (
    <>
      <div className="flex justify-center leading-[0]">
        {/* eslint-disable @next/next/no-img-element */}
        {logo
          ? <img src={logo} alt={name} className={`max-h-[72px] w-28 object-contain ${slim ? "lg:size-9 lg:rounded-lg" : ""}`} />
          : <>
            <img src="/mca-logo.svg" alt="My Class Assist" style={{ width: 112, height: "auto", maxHeight: 72, objectFit: "contain" }} className={slim ? "lg:hidden" : ""} />
            <img src="/mca-mark.svg" alt="" className={`hidden size-8 ${slim ? "lg:block" : ""}`} />
          </>}
        {/* eslint-enable @next/next/no-img-element */}
      </div>
      <button type="button" onClick={onToggle} aria-label={toggle} title={toggle} className="absolute -right-3.5 top-7 z-30 hidden size-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-sm hover:text-[#0294CE] lg:flex">{slim ? <PanelLeftOpen className="size-4" aria-hidden="true" /> : <PanelLeftClose className="size-4" aria-hidden="true" />}</button>
    </>
  );
}
