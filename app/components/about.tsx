"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";

/** Simple one-colour logos on a 24 x 24 grid. */
const LOGOS = {
  Epic: { color: "#fff", path: "M4.500 0h15A1.500 1.500 0 0 1 21 1.500v17.300a1.500 1.500 0 0 1-1 1.400L12 24l-8-3.800a1.500 1.500 0 0 1-1-1.400V1.500A1.500 1.500 0 0 1 4.500 0Zm.8 4.500v8h3v-1.500H6.900V9.200h1.300V7.700H6.900V6h1.400V4.500Zm3.900 0v8h1.600V9.600h.4c1.300 0 1.900-.7 1.900-1.900V6.400c0-1.200-.6-1.900-1.900-1.900Zm1.600 1.400h.3c.3 0 .4.200.4.500v1.300c0 .3-.1.500-.4.500h-.3Zm3.100-1.400v8h1.600v-8Zm4.400-.1c-1.200 0-1.900.7-1.900 1.900v4.400c0 1.200.7 1.900 1.900 1.900h.2c1 0 1.500-.6 1.500-1.700V9.500h-1.300v1.300c0 .3-.1.400-.3.400s-.4-.1-.4-.500V6.300c0-.4.1-.5.4-.5s.3.100.3.400v1.200H20V6.100c0-1.100-.5-1.700-1.500-1.700ZM7 15.500l5 3.200 5-3.200Z" },
  GitHub: { color: "#fff", path: "M12 .297c-6.630 0-12 5.373-12 12 0 5.303 3.438 9.800 8.205 11.385.6.113.82-.258.82-.577 0-.285-.010-1.040-.015-2.040-3.338.724-4.042-1.610-4.042-1.610C4.422 18.070 3.633 17.700 3.633 17.700c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.070 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.930 0-1.310.465-2.380 1.235-3.220-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.300 1.230.96-.267 1.980-.399 3-.405 1.020.006 2.040.138 3 .405 2.280-1.552 3.285-1.230 3.285-1.230.645 1.653.24 2.873.12 3.176.765.84 1.230 1.910 1.230 3.220 0 4.610-2.805 5.625-5.475 5.920.42.36.81 1.096.81 2.220 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" },
  PlayStation: { color: "#2f8fff", path: "M8.984 2.596v17.547l3.915 1.261V6.688c0-.69.304-1.151.794-.991.636.18.76.814.76 1.505v5.875c2.441 1.193 4.362-.002 4.362-3.152 0-3.237-1.126-4.675-4.438-5.827-1.307-.448-3.728-1.186-5.390-1.502zm4.656 16.241l6.296-2.275c.715-.258.826-.625.246-.818-.586-.192-1.637-.139-2.357.123l-4.205 1.500V14.980l.24-.085s1.201-.42 2.913-.615c1.696-.18 3.785.03 5.437.661 1.848.601 2.040 1.472 1.576 2.072-.465.6-1.622 1.036-1.622 1.036l-8.544 3.107V18.860zM1.807 18.600c-1.900-.545-2.214-1.668-1.352-2.320.801-.586 2.160-1.052 2.160-1.052l5.615-2.013v2.313L4.205 17c-.705.271-.825.632-.239.826.586.195 1.637.15 2.343-.12L8.247 17v2.074c-.12.030-.256.044-.39.073-1.939.331-3.996.196-6.038-.479z" },
  Spotify: { color: "#1ed760", path: "M12 0C5.400 0 0 5.400 0 12s5.400 12 12 12 12-5.400 12-12S18.660 0 12 0zm5.521 17.340c-.24.359-.66.48-1.021.24-2.820-1.740-6.360-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.560-1.021 8.520-.6 11.640 1.320.42.18.479.659.301 1.020zm1.440-3.300c-.301.42-.841.6-1.262.3-3.239-1.980-8.159-2.580-11.939-1.380-.479.12-1.020-.12-1.140-.6-.12-.48.12-1.021.6-1.141C9.600 9.900 15 10.561 18.720 12.840c.361.181.54.78.241 1.200zm.12-3.360C15.240 8.400 8.820 8.160 5.160 9.301c-.6.179-1.200-.181-1.380-.721-.18-.601.18-1.200.72-1.381 4.260-1.260 11.280-1.020 15.721 1.621.539.3.719 1.020.419 1.560-.299.421-1.020.599-1.559.3z" },
  Twitch: { color: "#a970ff", path: "M11.571 4.714h1.715v5.143H11.570zm4.715 0H18v5.143h-1.714zM6 0L1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143l-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" },
  X: { color: "#fff", path: "M18.901 1.153h3.680l-8.040 9.190L24 22.846h-7.406l-5.800-7.584-6.638 7.584H.474l8.600-9.830L0 1.154h7.594l5.243 6.932ZM17.610 20.644h2.039L6.486 3.240H4.298Z" },
  Xbox: { color: "#3cc13c", path: "M4.102 21.033C6.211 22.881 8.977 24 12 24c3.026 0 5.789-1.119 7.902-2.967 1.877-1.912-4.316-8.709-7.902-11.417-3.582 2.708-9.779 9.505-7.898 11.417zm11.160-14.406c2.500 2.961 7.484 10.313 6.076 12.912C23.002 17.480 24 14.861 24 12.004c0-3.340-1.365-6.362-3.570-8.536 0 0-.027-.022-.082-.042-.063-.022-.152-.045-.281-.045-.592 0-1.985.434-4.805 3.246zM3.654 3.426c-.057.020-.082.041-.086.042C1.365 5.642 0 8.664 0 12.004c0 2.854.998 5.473 2.661 7.533-1.401-2.605 3.579-9.951 6.080-12.910-2.820-2.813-4.216-3.245-4.806-3.245-.131 0-.223.021-.281.046v-.002zM12 3.551S9.055 1.828 6.755 1.746c-.903-.033-1.454.295-1.521.339C7.379.646 9.659 0 11.984 0H12c2.334 0 4.605.646 6.766 2.085-.068-.046-.615-.372-1.520-.339C14.946 1.828 12 3.545 12 3.545v.006z" },
  YouTube: { color: "#ff3b3b", path: "M4 3.700h16a4 4 0 0 1 4 4v8.600a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4V7.700a4 4 0 0 1 4-4Zm5.600 4.700v7.200l6.200-3.600Z" },
};

/** Accounts without a `url` have no public page, so tapping them copies the name instead. */
const ACCOUNTS: { site: keyof typeof LOGOS; name: string; url?: string }[] = [
  { site: "Epic", name: "FoxGodNeikos" },
  { site: "GitHub", name: "neikosfox95", url: "https://github.com/neikosfox95" },
  { site: "PlayStation", name: "FoxKingNeko" },
  // Spotify and YouTube open a search for the name until the exact page links are filled in here.
  { site: "Spotify", name: "Neikos", url: "https://open.spotify.com/search/Neikos/users" },
  { site: "Twitch", name: "neikosgamer", url: "https://www.twitch.tv/neikosgamer" },
  { site: "X", name: "NeikosGamer", url: "https://x.com/NeikosGamer" },
  { site: "Xbox", name: "neikosgamer2" },
  { site: "YouTube", name: "Neikos Gamer", url: "https://www.youtube.com/results?search_query=Neikos+Gamer&sp=EgIQAg%253D%253D" },
  { site: "YouTube", name: "Neikos Gamer", url: "https://www.youtube.com/results?search_query=Neikos+Gamer&sp=EgIQAg%253D%253D" },
];

/** Spread by fixed steps, so they look random but are the same on every visit. */
const BUBBLES = Array.from({ length: 30 }, (_, index) => {
  const size = 8 + (index * 17) % 46;
  const phase = (index * index * 13 + index * 29) % 100;
  const seconds = 13 + (index * 7) % 12;
  return { "--size": `${size}px`, "--x": `${(index * 38.2 + 4) % 100}%`, "--y": `${phase}cqh`, "--rise": `${seconds}s`, "--wait": `${-phase / 100 * seconds}s`, "--sway": `${10 + (index * 11) % 26}px` } as CSSProperties;
});

const COUNT = ACCOUNTS.length;
const DROP_MS = 950;
const FIRST_PUSH_MS = 1_250;
const PUSH_EVERY_MS = 330;
const PUSH_MS = 340;
const FLY_MS = 850;
const ORBIT_MS = 80_000;
const ALL_OUT_MS = FIRST_PUSH_MS + PUSH_EVERY_MS * (COUNT - 1) + PUSH_MS / 2 + FLY_MS;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const bounce = (t: number) => {
  if (t < 1 / 2.75) return 7.5625 * t * t;
  if (t < 2 / 2.75) return 7.5625 * (t - 1.5 / 2.75) ** 2 + .75;
  if (t < 2.5 / 2.75) return 7.5625 * (t - 2.25 / 2.75) ** 2 + .9375;
  return 7.5625 * (t - 2.625 / 2.75) ** 2 + .984375;
};
/** Flies slightly past its place, then settles back. */
const overshoot = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
/** Jumps around the circle, so the fox pushes left, right, up and down instead of going round in order. */
const slot = (index: number) => ((index * 4) % COUNT) / COUNT * Math.PI * 2 - Math.PI / 2;

export function AboutView() {
  const stage = useRef<HTMLDivElement>(null);
  const fox = useRef<HTMLImageElement>(null);
  const [copied, setCopied] = useState(-1);

  useEffect(() => {
    const box = stage.current;
    const image = fox.current;
    if (!box || !image) return;
    const chips = [...box.querySelectorAll<HTMLElement>(".orbit-item")];
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || Boolean(box.closest(".reduce-motion"));
    const pointer = window.matchMedia("(hover: hover)").matches ? ".orbit-item:hover, .orbit-item:focus-visible" : ".orbit-item:focus-visible";
    let clock = still ? ALL_OUT_MS : 0;
    let turn = 0;
    let speed = 0;
    let last = 0;
    let frame = 0;

    const draw = () => {
      const { width, height } = box.getBoundingClientRect();
      const widest = Math.max(...chips.map((chip) => chip.offsetWidth));
      const radiusX = Math.min(500, (width - widest) / 2 - 2);
      const radiusY = Math.min(260, (height - chips[0].offsetHeight) / 2 - 16);
      let pushX = 0;
      let pushY = 0;
      chips.forEach((chip, index) => {
        const start = FIRST_PUSH_MS + index * PUSH_EVERY_MS;
        const angle = slot(index) + turn;
        const push = Math.sin(clamp((clock - start) / PUSH_MS) * Math.PI);
        pushX += Math.cos(angle) * push * 44;
        pushY += Math.sin(angle) * push * 30;
        // The box leaves when the fox reaches the end of its push.
        const flight = clamp((clock - start - PUSH_MS / 2) / FLY_MS);
        const out = overshoot(flight);
        chip.style.visibility = flight > 0 ? "visible" : "hidden";
        chip.style.opacity = String(clamp(flight * 5));
        chip.style.transform = `translate(-50%, -50%) translate(${Math.cos(angle) * radiusX * out}px, ${Math.sin(angle) * radiusY * out}px) scale(${.35 + .65 * clamp(flight * 1.6)})`;
      });
      const fall = (bounce(clamp(clock / DROP_MS)) - 1) * (height / 2 + 260);
      image.style.visibility = "visible";
      image.style.transform = `translate(-50%, -50%) translate(${pushX}px, ${fall + pushY}px) rotate(${pushX * .22}deg)`;
    };

    const step = (now: number) => {
      // Capped, so nothing jumps after the tab was in the background.
      const passed = Math.min(50, last ? now - last : 16);
      last = now;
      clock += passed;
      // Slows to a stop while you point at a box, so it's easy to tap.
      const held = clock < ALL_OUT_MS || box.querySelector(pointer);
      speed += ((held ? 0 : 1) - speed) * Math.min(1, passed / 220);
      turn += passed * speed * Math.PI * 2 / ORBIT_MS;
      draw();
      frame = requestAnimationFrame(step);
    };

    if (still) draw(); else frame = requestAnimationFrame(step);
    const resize = new ResizeObserver(() => { if (still) draw(); });
    resize.observe(box);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); };
  }, []);

  useEffect(() => {
    if (copied < 0) return;
    const timer = window.setTimeout(() => setCopied(-1), 1_600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = (index: number) => navigator.clipboard.writeText(ACCOUNTS[index].name).then(() => setCopied(index)).catch(() => undefined);

  return <div className="about" ref={stage}>
    <h1 className="sr-only">About</h1>
    <div className="bubbles" aria-hidden="true">{BUBBLES.map((style, index) => <i key={index} style={style} />)}</div>
    {ACCOUNTS.map(({ site, name, url }, index) => {
      const content = <><svg viewBox="0 0 24 24" fill={LOGOS[site].color} fillRule="evenodd" aria-hidden="true"><path d={LOGOS[site].path} /></svg><span>{copied === index ? "Name copied" : name}</span></>;
      return url
        ? <a key={index} className="orbit-item" href={url} target="_blank" rel="noreferrer" title={site} aria-label={`${name} on ${site}`}>{content}</a>
        : <button key={index} className="orbit-item" onClick={() => void copy(index)} title={`${site}: copy name`} aria-label={`Copy ${site} name ${name}`}>{content}</button>;
    })}
    <img ref={fox} className="fox" src="/neko-fox.png" alt="Neko Hub" />
    <p className="sr-only" role="status">{copied >= 0 ? "Name copied" : ""}</p>
  </div>;
}
