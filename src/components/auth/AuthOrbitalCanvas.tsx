/**
 * Subtle animated orbital defense canvas for the CYBERSHIELD AI 2.0 Login portal.
 * Respects `prefers-reduced-motion` via Tailwind `motion-safe:`.
 */
export function AuthOrbitalCanvas() {
  return (
    <div className="relative flex flex-col items-center justify-center h-full w-full select-none" aria-hidden="true">
      <svg viewBox="0 0 520 520" className="w-full max-w-[460px] h-auto">
        <defs>
          <radialGradient id="authOrbGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#4E79FF" stopOpacity="0.26" />
            <stop offset="60%" stopColor="#0E1E38" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#081321" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="260" cy="260" r="220" fill="url(#authOrbGlow)" />
        <circle cx="260" cy="260" r="190" fill="none" stroke="#1E3A63" strokeWidth="1" strokeDasharray="6 8" />
        <circle cx="260" cy="260" r="145" fill="none" stroke="#254A7C" strokeWidth="1.2" className="origin-center motion-safe:animate-[spin_36s_linear_infinite]" strokeDasharray="40 24" />
        <circle cx="260" cy="260" r="102" fill="none" stroke="#4E79FF" strokeOpacity="0.45" strokeWidth="1.2" />
        <circle cx="260" cy="260" r="58" fill="none" stroke="#7695FF" strokeOpacity="0.55" strokeWidth="1.4" strokeDasharray="18 12" />

        {/* Telemetry signal vectors */}
        <polyline points="40,145 145,102 250,126" fill="none" stroke="#4E79FF" strokeWidth="2" strokeOpacity="0.85" />
        <circle cx="145" cy="102" r="4.5" fill="#7695FF" />
        <circle cx="250" cy="126" r="4.5" fill="#7695FF" />

        <polyline points="35,345 155,280 285,325" fill="none" stroke="#8B7DFF" strokeWidth="2" strokeOpacity="0.8" />
        <circle cx="155" cy="280" r="4.5" fill="#A59BFF" />
        <circle cx="285" cy="325" r="4.5" fill="#A59BFF" />

        <polyline points="60,415 185,355 315,375 460,305" fill="none" stroke="#55C6A1" strokeWidth="2" strokeOpacity="0.75" />
        <circle cx="185" cy="355" r="4" fill="#55C6A1" />
        <circle cx="315" cy="375" r="4" fill="#55C6A1" />

        {/* Scattered ambient telemetry dots */}
        {[
          [92, 82], [355, 118], [410, 215], [385, 365], [220, 435], [115, 210], [425, 145], [260, 62],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={2.5} fill="#4E79FF" fillOpacity="0.55" />
        ))}

        {/* Center shield ring */}
        <circle cx="260" cy="260" r="28" fill="#0B1728" stroke="#4E79FF" strokeWidth="2" />
        <path
          d="M260 244 L273 249.5 V260 C273 268.2 267.4 274.7 260 277.5 C252.6 274.7 247 268.2 247 260 V249.5 Z"
          fill="#4E79FF"
          fillOpacity="0.22"
          stroke="#7695FF"
          strokeWidth="1.6"
        />
      </svg>
    </div>
  );
}
