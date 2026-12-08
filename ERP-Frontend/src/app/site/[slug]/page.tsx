"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { API_BASE } from "@/lib/api";
import { SchoolSite, type SiteContent, type SiteSchool, type SiteTemplate } from "@/components/school-site";

interface Site { school: SiteSchool; template: SiteTemplate; content: SiteContent }

/** The public address of a school's own website: no sign-in, published content only. */
export default function SchoolWebsite() {
  const { slug } = useParams<{ slug: string }>();
  const [site, setSite] = useState<Site | null>(null);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let live = true;
    fetch(`${API_BASE}/public/school-site/${encodeURIComponent(slug)}`)
      .then(async (r) => {
        if (!r.ok) throw new Error(r.status === 404 ? "There is no website at this address." : "The website could not be loaded. Please try again.");
        const data = (await r.json()) as Site;
        if (live) { setSite(data); document.title = data.school.name; }
      })
      .catch((e: unknown) => { if (live) setProblem(e instanceof Error && !(e instanceof TypeError) ? e.message : "The website could not be loaded. Please try again."); });
    return () => { live = false; };
  }, [slug]);

  if (site) return <SchoolSite school={site.school} template={site.template} content={site.content} />;
  return <p role="status" className="grid min-h-screen place-items-center p-6 text-center text-slate-500">{problem || "Loading…"}</p>;
}
