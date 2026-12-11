import { BRAND_RED, PAPER_DARK } from "@/lib/brand";
import { parseTheme, type Theme } from "@/lib/prefs";

/**
 * Light / Dark / System. The choice is kept in localStorage, and in a cookie as
 * a backup (<html data-theme-pref>, from the server). THEME_SCRIPT turns it into
 * <html data-theme="light|dark">, which app/globals.css has the colours for.
 */
const KEY = "rz-theme";
/** Sent on window when the choice changes; `detail` is the new Theme. */
const EVENT = "rz-theme";

/**
 * Runs in <head> before first paint, so dark never flashes white. It stays on
 * to follow the phone (System), a change in Settings, and other open tabs.
 * localStorage wins over the cookie: pages opened offline carry an old one.
 * The page's theme-color tags only know the phone's setting, so it recolours
 * them, and again whenever React puts new ones in <head>. (A tag of our own
 * doesn't last: React takes it over and removes it on the next navigation.)
 */
export const THEME_SCRIPT = `(function(){
var r=document.documentElement,q=matchMedia("(prefers-color-scheme: dark)"),p=r.dataset.themePref;
function bar(){
var c=r.dataset.theme==="dark"?"${PAPER_DARK}":"${BRAND_RED}";
document.head.querySelectorAll('meta[name="theme-color"]').forEach(function(m){if(m.content!==c)m.content=c});
}
function a(e){
if(e&&e.detail)p=e.detail;else try{p=localStorage.getItem("${KEY}")||p}catch(x){}
r.dataset.theme=p==="dark"||(p!=="light"&&q.matches)?"dark":"light";
bar();
}
a();new MutationObserver(bar).observe(document.head,{childList:true});
if(q.addEventListener)q.addEventListener("change",a);
addEventListener("${EVENT}",a);addEventListener("storage",a);
})()`;

/** The choice of this visit, when the browser blocks localStorage. */
let unsaved: Theme | null = null;

/** The choice on this phone, or `fallback` when localStorage has none. */
export function readTheme(fallback: Theme): Theme {
  try {
    const stored = localStorage.getItem(KEY);
    return stored === null ? fallback : parseTheme(stored);
  } catch {
    return unsaved ?? fallback;
  }
}

/** Applies at once, offline too. */
export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    unsaved = theme; // the cookie remembers it for next time
  }
  window.dispatchEvent(new CustomEvent(EVENT, { detail: theme }));
}

/** For useSyncExternalStore: changes here and in other open tabs. */
export function subscribeTheme(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
