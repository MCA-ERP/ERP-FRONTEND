/**
 * A school's own website, in one of three designs. The same component draws the live preview in School Admin and the
 * public page, so what is previewed is what gets published. Everything is shown as plain text.
 */
export type SiteTemplate = "classic" | "modern" | "bright";
export interface SiteContent { heading: string; tagline: string; about: string; highlights: { title: string; text: string }[]; admissions: string; phone: string; email: string; address: string; map_link: string }
export interface SiteSchool { name: string; logo: string | null }

export const SITE_TEMPLATES: { key: SiteTemplate; name: string; about: string; swatch: string; starter: Pick<SiteContent, "tagline" | "highlights"> }[] = [
  {
    key: "classic", name: "Classic", about: "Navy and white, centred and formal.", swatch: "bg-[#14335c]",
    starter: { tagline: "Learning with discipline and care", highlights: [{ title: "Academics", text: "Strong foundations in every subject." }, { title: "Values", text: "Respect, honesty and responsibility." }, { title: "Activities", text: "Sports, arts and clubs for every child." }] },
  },
  {
    key: "modern", name: "Modern", about: "Clean blue, with large headings and cards.", swatch: "bg-[#0294ce]",
    starter: { tagline: "Curious minds, confident futures", highlights: [{ title: "Smart learning", text: "Lessons that build understanding, not just memory." }, { title: "Safe campus", text: "A caring place where every child is looked after." }, { title: "Beyond class", text: "Projects, competitions and clubs." }] },
  },
  {
    key: "bright", name: "Bright", about: "Warm colours, suited to primary and pre-primary.", swatch: "bg-gradient-to-r from-amber-400 to-rose-400",
    starter: { tagline: "A happy place to learn and grow", highlights: [{ title: "Play and learn", text: "Hands-on activities every day." }, { title: "Caring teachers", text: "Every child is known by name." }, { title: "Creativity", text: "Art, music and story time." }] },
  },
];

const LOOK = {
  classic: { page: "bg-white font-serif", bar: "bg-[#14335c] text-white", hero: "bg-[#f4f6fa] text-center text-[#14335c]", title: "text-[#14335c]", card: "border-t-4 border-[#14335c] bg-[#f4f6fa]", foot: "bg-[#14335c] text-white" },
  modern: { page: "bg-white", bar: "border-b border-slate-200 bg-white text-slate-900", hero: "bg-gradient-to-br from-[#0294ce] to-[#026f9b] text-white", title: "text-slate-900", card: "rounded-2xl border border-slate-200 bg-white shadow-sm", foot: "bg-slate-900 text-white" },
  bright: { page: "bg-[#fffaf3]", bar: "bg-white text-rose-600", hero: "bg-gradient-to-r from-amber-400 to-rose-400 text-center text-white", title: "text-rose-600", card: "rounded-3xl bg-amber-100", foot: "bg-rose-500 text-white" },
} as const;

export function SchoolSite({ school, template, content }: { school: SiteSchool; template: SiteTemplate; content: SiteContent }) {
  const look = LOOK[template] ?? LOOK.classic;
  const cards = content.highlights.filter((h) => h.title || h.text);
  const contact = content.phone || content.email || content.address || content.map_link;
  const heading = (t: string) => <h2 className={`mb-3 text-xl font-bold ${look.title}`}>{t}</h2>;
  return (
    <div className={`text-slate-700 ${look.page}`}>
      <header className={`flex flex-wrap items-center gap-3 px-6 py-3 ${look.bar}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the school's own uploaded logo */}
        {school.logo && <img src={school.logo} alt="" className="size-10 rounded-lg bg-white object-contain" />}
        <span className="text-lg font-bold">{school.name}</span>
      </header>
      <section className={`px-6 py-12 ${look.hero}`}>
        <h1 className="break-words text-3xl font-bold leading-tight">{content.heading || school.name}</h1>
        {content.tagline && <p className="mt-2 break-words text-lg opacity-90">{content.tagline}</p>}
      </section>
      <main className="mx-auto max-w-4xl space-y-9 px-6 py-9">
        {content.about && <section>{heading("About us")}<p className="whitespace-pre-line break-words leading-relaxed">{content.about}</p></section>}
        {cards.length > 0 && (
          <section>
            {heading("Why our school")}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              {cards.map((h, i) => <div key={i} className={`break-words p-5 ${look.card}`}><h3 className="font-bold text-slate-900">{h.title}</h3><p className="mt-1 text-sm">{h.text}</p></div>)}
            </div>
          </section>
        )}
        {content.admissions && <section>{heading("Admissions")}<p className="whitespace-pre-line break-words leading-relaxed">{content.admissions}</p></section>}
        {contact && (
          <section>
            {heading("Contact us")}
            <ul className="space-y-1 break-words">
              {content.phone && <li>Phone: {content.phone}</li>}
              {content.email && <li>Email: {content.email}</li>}
              {content.address && <li>Address: {content.address}</li>}
              {content.map_link.startsWith("https://") && <li><a href={content.map_link} target="_blank" rel="noopener noreferrer" className="font-semibold underline">Find us on the map</a></li>}
            </ul>
          </section>
        )}
      </main>
      <footer className={`px-6 py-4 text-center text-xs ${look.foot}`}>© {new Date().getFullYear()} {school.name}</footer>
    </div>
  );
}
