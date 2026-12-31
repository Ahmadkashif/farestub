import { name } from "./logo-name";
/** A ticket coupon with its stub torn and moved to a new place. */
export const Symbol = () => <><path fillRule="evenodd" d="M2 12h27v5.2a3.2 3.2 0 0 0 0 6.4v.8a3.2 3.2 0 0 0 0 6.4V36H2zM7 18h15v3.4H7zM7 25h10v3.4H7z" /><path d="M33.5 6.5H46V30.5H33.5v-5.2a3.2 3.2 0 0 0 0-6.4v-.8a3.2 3.2 0 0 0 0-6.4z" /></>;
/** The name is drawn, not typed, so it looks the same before the font loads. */
export const Logo = () => <svg viewBox={`0 0 ${name.width} 48`} role="img" aria-label="Farestub" fill="currentColor"><Symbol /><path d={name.path} /></svg>;
