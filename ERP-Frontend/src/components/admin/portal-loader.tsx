"use client";
import { useSchoolBrand } from "@/components/brand-theme";

/**
 * The screen shown while a portal opens: the three tiles of the logo as pieces of coloured glass, floating in 3D over
 * a frosted pane, with soft lights drifting behind it. All CSS and inline SVG, so it adds no weight. The portal takes
 * its place the moment it is ready.
 * Signed in to a school, it wears that school: its logo on the glass, its name, and its colour in the lights.
 */
const TILES = [
  { key: "m", colour: "#0a7f5b", box: "0 0 80.74 91.04", x: 0 },
  { key: "c", colour: "#0294ce", box: "84.74 0 80.74 91.04", x: 84.74 },
  { key: "a", colour: "#e53a35", box: "169.48 0 92.08 91.04", x: 169.48 },
] as const;
const FLAG = "M259.16.03l-17.24,2.94c-1.64.28-2.28,2.29-1.1,3.47l2.33,2.32c.8.8.8,2.1,0,2.9l-.44.44c-2.07-1.15-4.46-1.8-7-1.8h-51.75c-8.01,0-14.49,6.49-14.49,14.49v51.75c0,8.01,6.49,14.49,14.49,14.49h51.75c8.01,0,14.49-6.49,14.49-14.49V24.79c0-1.96-.39-3.83-1.1-5.54l.82-.83c.8-.8,2.1-.8,2.9,0l2.33,2.32c1.18,1.18,3.19.53,3.47-1.11l2.9-17.25c.23-1.39-.97-2.6-2.36-2.36Z";
const LETTER = {
  m: "57.65 23.84 40.62 47.09 23.09 23.84 12.29 23.84 12.29 77.48 23.45 77.48 23.45 42.17 39.65 63.8 41.09 63.8 57.29 42.92 57.29 77.48 68.45 77.48 68.45 23.84 57.65 23.84",
  c: "M127.16,78.35c-3.84,0-7.41-.7-10.69-2.09-3.29-1.39-6.16-3.34-8.6-5.83-2.45-2.5-4.36-5.42-5.72-8.78-1.37-3.36-2.05-7.03-2.05-11.02s.67-7.67,2.02-11.05,3.24-6.31,5.69-8.78c2.45-2.47,5.32-4.39,8.6-5.76s6.88-2.05,10.76-2.05,7.38.65,10.48,1.94c3.1,1.3,5.72,3.02,7.88,5.18,2.16,2.16,3.7,4.56,4.61,7.2l-9.86,4.75c-.91-2.59-2.51-4.74-4.79-6.44-2.28-1.7-5.05-2.56-8.32-2.56s-5.95.74-8.35,2.23c-2.4,1.49-4.26,3.54-5.58,6.16-1.32,2.62-1.98,5.68-1.98,9.18s.66,6.58,1.98,9.22,3.18,4.7,5.58,6.19c2.4,1.49,5.18,2.23,8.35,2.23s6.04-.85,8.32-2.56c2.28-1.7,3.88-3.85,4.79-6.44l9.86,4.75c-.91,2.64-2.45,5.04-4.61,7.2-2.16,2.16-4.79,3.89-7.88,5.18s-6.59,1.94-10.48,1.94Z",
  a: "M217.26,23.84h-14.83l-18.14,53.64h12.1l3.6-10.94h19.66l3.6,10.94h12.17l-18.14-53.64ZM203.07,56.82l6.76-20.7,6.7,20.7h-13.46Z",
};

function Tile({ tile }: { tile: (typeof TILES)[number] }) {
  const square = { x: tile.x, y: 10.3, width: 80.74, height: 80.74, rx: 14.49 };
  const shape = (fill: string, opacity: number, edge?: boolean) => {
    const props = { fill, fillOpacity: opacity, stroke: edge ? "#fff" : undefined, strokeOpacity: 0.75, strokeWidth: edge ? 1.4 : undefined };
    return tile.key === "a" ? <path d={FLAG} {...props} /> : <rect {...square} {...props} />;
  };
  return (
    <div className={`mca-glass-tile mca-glass-tile-${tile.key}`}>
      {/* two fainter copies behind give the glass its thickness */}
      {[2, 1].map((depth) => <svg key={depth} viewBox={tile.box} className={`mca-glass-depth mca-glass-depth-${depth}`}>{shape(tile.colour, 0.35)}</svg>)}
      <svg viewBox={tile.box} className="mca-glass-face">
        <defs>
          <linearGradient id={`mca-sheen-${tile.key}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.65" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        {shape(tile.colour, 0.82)}
        {shape(`url(#mca-sheen-${tile.key})`, 1, true)}
        {tile.key === "m" ? <polygon points={LETTER.m} fill="#fff" /> : <path d={LETTER[tile.key]} fill="#fff" />}
      </svg>
    </div>
  );
}

export function PortalLoader() {
  const school = useSchoolBrand();
  const own = !!school?.primary_color && school.primary_color.toLowerCase() !== "#0294ce";
  return (
    <div className={`mca-load ${own ? "mca-load-school" : ""} ${school ? "" : "mca-load-wait"} relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#dceff9] via-white to-[#f3f5f7] px-6`} role="status">
      <div className="mca-glass-scene">
        <span aria-hidden="true" className="mca-glass-orb mca-glass-orb-green" />
        <span aria-hidden="true" className="mca-glass-orb mca-glass-orb-blue" />
        <span aria-hidden="true" className="mca-glass-orb mca-glass-orb-red" />
        <div className="mca-glass-stage">
          <div aria-hidden="true" className="mca-glass-pane" />
          {!school
            // whose screen this is isn't known yet: a plain pane of glass, so nobody sees one logo and then another
            ? <div aria-hidden="true" className="mca-glass-tiles"><div className="mca-glass-tile mca-glass-badge mca-glass-badge-wait" /></div>
            : school.logo
            // eslint-disable-next-line @next/next/no-img-element
            ? <div className="mca-glass-tiles"><div className="mca-glass-tile mca-glass-badge"><img src={school.logo} alt="" /></div></div>
            : <div aria-hidden="true" className="mca-glass-tiles">{TILES.map((t) => <Tile key={t.key} tile={t} />)}</div>}
          <div className="mca-glass-foot">
            {school?.name && <p className="mb-3 truncate text-base font-bold text-slate-900">{school.name}</p>}
            <div className="h-1.5 overflow-hidden rounded-full bg-white/70" aria-hidden="true"><div className="mca-load-bar h-full rounded-full" /></div>
            <p className="mt-3 text-sm font-semibold tracking-wide text-[#014a67]">Loading your dashboard…</p>
          </div>
        </div>
      </div>
    </div>
  );
}
