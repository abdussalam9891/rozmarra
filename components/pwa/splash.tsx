/**
 * Launch screen: the logo draws itself, the ₹ coin pops, "Rozmarra" rises in
 * letter by letter, then the whole screen fades away (about 1.4 s in all).
 *
 * Pure CSS (styles in app/globals.css, `.rz-splash`), rendered on the server,
 * so it is on screen from the first paint, before any JS runs. It starts on the
 * same cream as the phone's own PWA splash (manifest background_color), so the
 * hand-over from the OS splash is seamless. (In dark it is dark; a manifest has
 * only one background colour, so an Android launch still starts on cream.) Shown once a day per phone: the
 * inline script in app/layout.tsx hides it on later reloads, and it is skipped
 * entirely for "reduce motion".
 */
const WORD = "Rozmarra";

export function Splash({ tagline }: { tagline: string }) {
  return (
    <div className="rz-splash" aria-hidden>
      <div className="rz-splash-inner">
        <svg viewBox="96 110 304 330" className="rz-splash-logo">
          <g
            fill="none"
            stroke="currentColor"
            strokeWidth="46"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path className="rz-draw rz-d1" pathLength={1} d="M178 395 V214" />
            <path
              className="rz-draw rz-d2"
              pathLength={1}
              d="M122 236 L256 132 L322 182 C392 232 376 318 290 318 L190 318"
            />
            <path className="rz-draw rz-d3" pathLength={1} d="M268 318 L374 404" />
          </g>
          <g className="rz-windows" fill="var(--gold)">
            <rect x="236" y="188" width="18" height="18" rx="3" />
            <rect x="258" y="188" width="18" height="18" rx="3" />
            <rect x="236" y="210" width="18" height="18" rx="3" />
            <rect x="258" y="210" width="18" height="18" rx="3" />
          </g>
          <g className="rz-coin">
            <circle cx="170" cy="388" r="58" fill="var(--gold)" stroke="var(--rz-splash-bg)" strokeWidth="12" />
            <g
              fill="none"
              stroke="var(--coin-ink)"
              strokeWidth="9"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path className="rz-draw rz-d4" pathLength={1} d="M146 362 H194" />
              <path className="rz-draw rz-d4" pathLength={1} d="M146 380 H194" />
              <path className="rz-draw rz-d5" pathLength={1} d="M156 362 C192 362 192 400 156 400" />
              <path className="rz-draw rz-d6" pathLength={1} d="M158 400 L190 424" />
            </g>
          </g>
        </svg>

        <p className="rz-splash-word">
          {WORD.split("").map((ch, i) => (
            <span key={i} style={{ animationDelay: `${430 + i * 38}ms` }}>
              {ch}
            </span>
          ))}
        </p>
        <p className="rz-splash-tagline">{tagline}</p>
      </div>
    </div>
  );
}

/**
 * Runs before first paint: show the splash at most once a day per phone.
 * (sessionStorage resets every time the installed app is closed, which made
 * it play on almost every open and slowed down logging.)
 */
export const SPLASH_ONCE_SCRIPT =
  "try{var l=localStorage,d=new Date().toDateString();if(l.getItem('rz-splash')===d)document.documentElement.dataset.splash='off';else l.setItem('rz-splash',d)}catch(e){}";
