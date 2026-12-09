/**
 * The screen shown while a portal opens: a turning cube in the three brand colours (M, C, A), rings circling it, and a
 * soft shadow on the floor. All CSS, so it adds no weight. The portal takes its place the moment it is ready.
 */
const FACES: [string, string, string][] = [
  ["mca-load-front", "M", "bg-[#0294ce]"],
  ["mca-load-back", "C", "bg-[#0a7f5b]"],
  ["mca-load-right", "A", "bg-[#e53a35]"],
  ["mca-load-left", "M", "bg-[#026f9b]"],
  ["mca-load-top", "", "bg-[#dceff9]"],
  ["mca-load-bottom", "", "bg-[#026f9b]"],
];

export function PortalLoader() {
  return (
    <div className="mca-load flex min-h-screen flex-col items-center justify-center gap-10 bg-gradient-to-b from-[#dceff9] via-white to-[#f3f5f7] px-6" role="status">
      <div className="mca-load-scene" aria-hidden="true">
        <div className="mca-load-ring mca-load-ring-a"><i /></div>
        <div className="mca-load-ring mca-load-ring-b"><i /></div>
        <div className="mca-load-cube">
          {FACES.map(([face, letter, colour]) => (
            <span key={face} className={`mca-load-face ${face} ${colour}`}>{letter}</span>
          ))}
        </div>
        <div className="mca-load-shadow" />
      </div>

      <div className="w-full max-w-xs text-center">
        <div className="h-1.5 overflow-hidden rounded-full bg-[#dceff9]" aria-hidden="true"><div className="mca-load-bar h-full rounded-full" /></div>
        <p className="mt-3 text-sm font-semibold tracking-wide text-[#026f9b]">Loading your dashboard…</p>
      </div>
    </div>
  );
}
