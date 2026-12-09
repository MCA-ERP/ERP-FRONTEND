import Link from "next/link";

export interface AnswerLink { label: string; href: string }

// amounts, dates, percentages and counts stand out; codes such as B-101 or C-1 are left as they are
const KEY = /(₹\s?\d[\d,]*(?:\.\d+)?|(?<![\w-])\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?: \d{4})?|(?<![\w\-‑.,/])\d[\d,]*(?:\.\d+)?(?:\s?%)?(?![\w\-‑/]))/g;

const strong = "font-bold text-slate-900";

/** Bold where the assistant marked it (a page it names is a link) and on figures. Nothing else is interpreted, so no markup can slip in. */
function Inline({ text, links, onOpen }: { text: string; links: AnswerLink[]; onOpen: () => void }) {
  return <>{text.split("**").map((part, i) => {
    if (!(i % 2)) return part.split(KEY).map((bit, j) => (j % 2 ? <strong key={i + "-" + j} className={strong}>{bit}</strong> : bit));
    const link = links.find((l) => l.label === part.trim());
    return link
      ? <Link key={i} href={link.href} onClick={onOpen} className="font-bold text-[#026f9b] underline underline-offset-2 hover:text-[#014a67]">{part}</Link>
      : <strong key={i} className={strong}>{part}</strong>;
  })}</>;
}

type Block = { kind: "text"; text: string } | { kind: "list"; items: string[] };

const BULLET = /^\s*(?:[-•*]|\d{1,2}[.)])\s+/;

function blocks(text: string): Block[] {
  const out: Block[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    if (BULLET.test(line)) {
      const last = out[out.length - 1];
      const item = line.replace(BULLET, "");
      if (last?.kind === "list") last.items.push(item); else out.push({ kind: "list", items: [item] });
    } else out.push({ kind: "text", text: line.replace(/^#+\s*/, "") });
  }
  return out;
}

/** "Amount collected: ₹0" is shown as a row: the name on the left, the figure on the right. */
const pair = (item: string) => {
  const m = /^([^:]{2,34}):\s+(.{1,30})$/.exec(item.replaceAll("**", ""));
  return m ? { name: m[1], value: m[2] } : null;
};

/** One answer of the assistant: the direct answer first, then its details as rows or points. */
export function Answer({ text, links, onOpen }: { text: string; links: AnswerLink[]; onOpen: () => void }) {
  return (
    <div className="space-y-2">
      {blocks(text).map((b, i) => b.kind === "text"
        ? <p key={i} className={i === 0 ? "text-[14px] font-medium text-slate-900" : undefined}><Inline text={b.text} links={links} onOpen={onOpen} /></p>
        : (
          <ul key={i} className="overflow-hidden rounded-xl border border-slate-100 bg-[#f3f9fd]">
            {b.items.map((item, j) => {
              const row = pair(item);
              return (
                <li key={j} className="border-b border-white px-3 py-1.5 last:border-b-0">
                  {row
                    ? <span className="flex items-baseline justify-between gap-3"><span className="text-slate-600">{row.name}</span><strong className={strong + " text-right"}>{row.value}</strong></span>
                    : <span className="flex gap-2"><span className="mt-[7px] size-1.5 shrink-0 rounded-full bg-[#0294ce]" aria-hidden="true" /><span className="min-w-0"><Inline text={item} links={links} onOpen={onOpen} /></span></span>}
                </li>
              );
            })}
          </ul>
        ))}
    </div>
  );
}
