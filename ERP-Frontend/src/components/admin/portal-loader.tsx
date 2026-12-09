/**
 * The screen shown while a portal opens: the school bus drives to school, picking up stars on the way. It only fills the
 * waiting time: the portal takes its place the moment it is ready, wherever the bus has got to.
 */
const STARS = [22, 40, 58, 76];

export function PortalLoader() {
  return (
    <div className="mca-load flex min-h-screen flex-col items-center justify-center gap-6 bg-gradient-to-b from-[#dceff9] to-white px-6" role="status">
      <div className="relative h-52 w-full max-w-2xl overflow-hidden rounded-3xl border border-[#bae6fd] bg-gradient-to-b from-[#e0f2fe] to-[#f0f9ff] shadow-sm" aria-hidden="true">
        {[["8%", "18px", "0s"], ["46%", "44px", "-7s"], ["80%", "12px", "-13s"]].map(([left, top, delay]) => (
          <span key={left} className="mca-load-cloud absolute h-4 w-16 rounded-full bg-white" style={{ left, top, animationDelay: delay }} />
        ))}

        {/* the school, where the road ends */}
        <svg viewBox="0 0 96 96" className="absolute bottom-10 right-3 size-24">
          <path d="M48 6v20" stroke="#026f9b" strokeWidth="2" />
          <path d="M49 7h14l-4 5 4 5H49z" fill="#0294ce" />
          <path d="M6 48 48 24l42 24z" fill="#026f9b" />
          <rect x="12" y="46" width="72" height="50" fill="#fff" stroke="#0294ce" strokeWidth="2" />
          <rect x="41" y="70" width="14" height="26" rx="7" fill="#026f9b" />
          {[20, 66].flatMap((x) => [55, 76].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="10" height="10" rx="2" fill="#bae6fd" />))}
          <circle cx="48" cy="55" r="6" fill="#dceff9" stroke="#026f9b" strokeWidth="2" />
        </svg>

        {/* the road */}
        <div className="absolute inset-x-0 bottom-0 h-11 bg-[#334155]">
          <div className="mca-load-road mt-5 h-1" />
        </div>

        {STARS.map((at, i) => (
          <svg key={at} viewBox="0 0 20 20" className="mca-load-star absolute bottom-[4.5rem] size-5" style={{ left: `${at}%`, animationDelay: `${0.9 + i * 1.1}s` }}>
            <path d="m10 1 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L10 15.2 4.4 18.3l1.2-6.3L1 7.6l6.3-.8z" fill="#0294ce" />
          </svg>
        ))}

        {/* the bus */}
        <div className="mca-load-drive absolute bottom-5 w-28">
          <svg viewBox="0 0 112 62" className="mca-load-bounce w-full">
            <path d="M4 10a8 8 0 0 1 8-8h72a14 14 0 0 1 13 9l11 22v15a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z" fill="#0294ce" />
            {[12, 33, 54].map((x) => <rect key={x} x={x} y="10" width="17" height="16" rx="3" fill="#e0f2fe" />)}
            <path d="M77 10h9a5 5 0 0 1 4.6 3l6 13H77z" fill="#e0f2fe" />
            <rect x="4" y="32" width="102" height="5" fill="#fff" />
            <text x="40" y="47" textAnchor="middle" fontSize="9" fontWeight="800" fill="#fff">MCA</text>
            {[26, 84].map((cx) => (
              <g key={cx} className="mca-load-wheel" style={{ transformOrigin: `${cx}px 52px` }}>
                <circle cx={cx} cy="52" r="9" fill="#111827" />
                <circle cx={cx} cy="52" r="4" fill="#cbd5e1" />
                <path d={`M${cx - 4} 52h8M${cx} 48v8`} stroke="#475569" strokeWidth="1.5" />
              </g>
            ))}
          </svg>
        </div>
      </div>

      <div className="w-full max-w-2xl text-center">
        <div className="h-2.5 overflow-hidden rounded-full bg-[#dceff9]" aria-hidden="true"><div className="mca-load-bar h-full rounded-full bg-[#0294ce]" /></div>
        <p className="mt-3 text-sm font-semibold text-[#026f9b]">Loading your dashboard…</p>
      </div>
    </div>
  );
}
