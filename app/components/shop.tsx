"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Check, ChevronRight, Clock, ExternalLink, X } from "lucide-react";
import type { CosmeticModel, ShopEntry, ShopModel, ShopPart } from "../../lib/api/client";
import { Art, BackTo, Empty, ItemActions, LoadingGrid, Modal, PageHead, toneOf, type Hub } from "./ui";

export type ShopState = { shop: ShopModel | null; failed: boolean };

const KINDS: Array<{ kind: ShopEntry["kind"] | "All"; label: string }> = [
  { kind: "All", label: "Everything" }, { kind: "Bundle", label: "Bundles" }, { kind: "Cosmetic", label: "Skins and items" }, { kind: "Jam Track", label: "Music" }, { kind: "Car or instrument", label: "Cars and instruments" },
];

function timeLeft(until: string, now: number) {
  const minutes = Math.max(0, Math.floor((Date.parse(until) - now) / 60_000));
  const hours = Math.floor(minutes / 60);
  return hours >= 48 ? `${Math.floor(hours / 24)} days` : hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

const tileColors = (entry: ShopEntry) => ({ "--c1": entry.colors[0] ?? "#2f6f4a", "--c2": entry.colors[1] ?? "#12351f", "--c3": entry.colors[2] ?? entry.colors[1] ?? "#2f6f4a", "--c4": entry.colors[3] ?? "#12351f" }) as CSSProperties;
const isDiscounted = (entry: ShopEntry) => entry.price !== null && entry.regularPrice !== null && entry.regularPrice > entry.price;

export function Price({ entry }: { entry: ShopEntry }) {
  if (entry.price === null) return <span className="price">See price in game</span>;
  return <span className="price"><i aria-hidden="true">V</i><strong>{entry.price.toLocaleString()}</strong><span className="sr-only"> V-Bucks</span>{isDiscounted(entry) && <s><span className="sr-only">instead of </span>{entry.regularPrice?.toLocaleString()}</s>}</span>;
}

/** Characters fill the card and rise above it. Everything else is shown whole, so nothing gets cut off. */
function artFit(entry: ShopEntry) {
  if (entry.kind === "Jam Track") return "is-album";
  if (entry.kind === "Bundle" && entry.section === "Cars" && entry.contains.length > 1) return "is-scene";
  if (entry.kind === "Bundle" && entry.size > 1) return "is-tall is-group";
  return entry.subtitle === "Outfit" ? "is-tall" : "is-whole";
}

type Placed = { entry: ShopEntry; wide: number; narrow: number };

/**
 * Four columns, and three kinds of row: four singles, a double with two singles, or two doubles.
 * When a section doesn't add up to full rows, its last singles become doubles, or its last two doubles become singles.
 * Only an offer that is alone in its section gets a row to itself.
 */
function placeOffers(entries: ShopEntry[]): Placed[] {
  const waiting = entries.map((entry) => ({ entry, span: entry.subtitle === "Wheel" ? 1 : Math.min(entry.size, 2) }));
  const total = (cards: typeof waiting) => cards.reduce((sum, card) => sum + card.span, 0);
  for (let index = waiting.length - 1; index >= 0 && total(waiting) % 4; index -= 1) waiting[index].span = 2;
  if (total(waiting) % 4 && waiting.length > 2) for (const card of waiting.slice(-2)) card.span = 1;
  const placed: Placed[] = [];
  while (waiting.length) {
    const row: typeof waiting = [];
    for (let index = 0; index < waiting.length && total(row) < 4;) {
      if (total(row) + waiting[index].span <= 4) row.push(...waiting.splice(index, 1));
      else index += 1;
    }
    // Two singles stay side by side, which also makes them a pair on phones.
    const first = row[0].span;
    row.sort((a, b) => Number(a.span !== first) - Number(b.span !== first));
    for (const { entry, span } of row) placed.push({ entry, wide: span / total(row), narrow: span / 2 });
  }
  return placed;
}

function Offer({ entry, wide, narrow, hub }: Placed & { hub: Hub }) {
  const owned = entry.cosmeticIds.length > 0 && entry.cosmeticIds.every((id) => hub.owned.has(id));
  const isNew = entry.banner === "New";
  return <button className={`offer size-${entry.size} ${artFit(entry)}`} style={{ ...tileColors(entry), "--wide": wide, "--narrow": narrow } as CSSProperties} onClick={() => hub.openOffer(entry)}>
    <span className="offer-art"><Art src={entry.imageUrl} alt="" /></span>
    {(owned || entry.banner) && <span className={owned ? "tag is-owned" : isNew ? "tag is-new" : "tag"}>{owned && <Check aria-hidden="true" />}{owned ? "Owned" : isNew ? "New!" : entry.banner}</span>}
    <span className="offer-copy">
      <span className="offer-name">{entry.name}</span>
      <Price entry={entry} />
    </span>
    <span className="offer-strip"><span>{entry.kind === "Bundle" ? `Bundle, ${entry.subtitle}` : entry.subtitle}</span>{entry.hasStyles && <span className="offer-styles">+ <i>selectable </i>styles</span>}</span>
  </button>;
}

export function OfferGrid({ entries, hub }: { entries: ShopEntry[]; hub: Hub }) {
  return <div className="offers">{placeOffers(entries).map((placed) => <Offer key={placed.entry.id} {...placed} hub={hub} />)}</div>;
}

const sectionId = (index: number) => `shop-section-${index}`;
/** Scrolls smoothly so you can see where you're going, unless motion is turned off. */
function jumpTo(index: number) {
  const section = document.getElementById(sectionId(index));
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector(".reduce-motion");
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: "start", behavior: still ? "auto" : "smooth" });
}

/** The section being read, so the list on the left can show where you are. */
function useCurrentSection(count: number, resetKey: string) {
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) if (entry.isIntersecting) setCurrent(Number(entry.target.id.slice(sectionId(0).length - 1)));
    }, { rootMargin: "-110px 0px -80% 0px" });
    for (let index = 0; index < count; index += 1) {
      const section = document.getElementById(sectionId(index));
      if (section) observer.observe(section);
    }
    return () => observer.disconnect();
  }, [count, resetKey]);
  return current;
}

function ShopSection({ title, index, entries, hub }: { title: string; index: number; entries: ShopEntry[]; hub: Hub }) {
  return <section className="shop-section" id={sectionId(index)} tabIndex={-1} aria-label={title}>
    <h2>{title}</h2>
    <OfferGrid entries={entries} hub={hub} />
  </section>;
}

export function ShopView({ state, hub }: { state: ShopState; hub: Hub }) {
  const [kind, setKind] = useState<ShopEntry["kind"] | "All">("All");
  const now = useNow();
  const { shop } = state;
  const sections = useMemo(() => {
    const groups = new Map<string, ShopEntry[]>();
    for (const entry of shop?.entries ?? []) if (kind === "All" || entry.kind === kind) groups.set(entry.section, [...groups.get(entry.section) ?? [], entry]);
    return [...groups];
  }, [shop, kind]);
  const current = useCurrentSection(sections.length, kind);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const list = nav.current;
    const button = list?.querySelector<HTMLElement>("[aria-current]");
    if (!list || !button) return;
    if (button.offsetTop < list.scrollTop + 40) list.scrollTop = button.offsetTop - 40;
    else if (button.offsetTop + button.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = button.offsetTop + button.offsetHeight - list.clientHeight;
  }, [current]);

  return <>
    <PageHead title="Item Shop" aside={shop && <p className="countdown"><Clock aria-hidden="true" /> New items in <strong>{timeLeft(shop.resetsAt, now)}</strong></p>}>
      On sale in Fortnite today. Prices are in V-Bucks, the game&apos;s own money.
    </PageHead>
    {shop ? <>
      <div className="tools">
        <div className="chips" role="group" aria-label="Show">{KINDS.map(({ kind: name, label }) => <button key={name} aria-pressed={kind === name} onClick={() => setKind(name)}>{label}</button>)}</div>
        <label className="jump">Go to <select value="" onChange={(event) => jumpTo(Number(event.target.value))}><option value="" disabled>Choose a section</option>{sections.map(([title], index) => <option key={title} value={index}>{title}</option>)}</select></label>
      </div>
      <div className="shop-layout">
        <nav className="shop-nav" aria-label="Shop sections" ref={nav}><h2>Sections</h2>{sections.map(([title, entries], index) => <button key={title} aria-current={current === index ? "location" : undefined} onClick={() => jumpTo(index)}><span>{title}</span><small>{entries.length}</small></button>)}</nav>
        <div>{sections.map(([title, entries], index) => <ShopSection key={`${kind}-${title}`} title={title} index={index} entries={entries} hub={hub} />)}</div>
      </div>
    </> : state.failed ? <Empty title="The shop didn't load">It will try again in a few minutes. You can also use Refresh now in Settings.</Empty> : <LoadingGrid count={10} note="Loading today's shop..." />}
  </>;
}

export function OfferDetail({ entry, hub, back, onClose }: { entry: ShopEntry; hub: Hub; back?: string; onClose: () => void }) {
  const byId = useMemo(() => new Map(hub.items.map((item) => [item.id, item])), [hub.items]);
  // The feed lists cosmetics first, so names and ids line up by position.
  const contents = entry.contains.map((part, index): { part: ShopPart; item?: CosmeticModel } => ({ part, item: byId.get(entry.cosmeticIds[index] ?? "") }));
  const single = contents.length === 1 ? contents[0].item : undefined;
  return <Modal className="detail" labelledBy="offer-title" onClose={onClose}>
    <div className="detail-art is-offer" style={tileColors(entry)}><Art src={entry.imageUrl} alt="" eager /></div>
    <div className="detail-copy">
      <button className="close" onClick={onClose} aria-label="Close details"><X aria-hidden="true" /></button>
      <BackTo name={back} onClick={onClose} />
      <h2 id="offer-title">{entry.name}</h2>
      <p className="detail-type">{entry.kind === "Bundle" ? `Bundle, ${entry.subtitle}` : entry.subtitle}</p>
      <p className="detail-price"><Price entry={entry} />{isDiscounted(entry) && <span className="saving">You save {((entry.regularPrice ?? 0) - (entry.price ?? 0)).toLocaleString()} V-Bucks</span>}</p>
      {single ? <><p>{single.description}</p><ItemActions item={single} hub={hub} large /></>
        : contents.length > 1 && <><h3>What you get</h3><ul className="contents">{contents.map(({ part, item }, index) => <li key={`${part.name}-${index}`}>
          <button onClick={() => item ? hub.open(item) : hub.openPart(part, entry)}><Art src={item?.imageUrl ?? part.thumbUrl} alt="" /><span>{part.name}<small>{item?.type ?? part.type}</small></span>{item && hub.owned.has(item.id) ? <em>Owned</em> : <ChevronRight aria-hidden="true" />}</button>
        </li>)}</ul></>}
      <p className="detail-foot">{entry.leavesAt && <>In the shop until {new Date(entry.leavesAt).toLocaleDateString("en-US", { month: "long", day: "numeric" })}. </>}Buy it inside Fortnite.</p>
      <a className="btn primary store-link" href={entry.storeUrl ?? "https://www.fortnite.com/item-shop"} target="_blank" rel="noreferrer">{entry.storeUrl ? "View on Fortnite.com" : "Open the shop on Fortnite.com"}<ExternalLink aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
      {entry.storeUrl && <p className="store-credit"><a href="https://itemshop.gg/fortnite" target="_blank" rel="noreferrer">Data from itemshop.gg</a></p>}
    </div>
  </Modal>;
}

/** For things the cosmetics list doesn't cover, such as loading screens, shoes and car parts. */
export function PartDetail({ part, entry, back, onClose }: { part: ShopPart; entry: ShopEntry; back?: string; onClose: () => void }) {
  return <Modal className="detail" labelledBy="part-title" onClose={onClose}>
    <div className="detail-art is-offer" style={tileColors(entry)}><Art src={part.imageUrl} alt={part.name} eager /></div>
    <div className="detail-copy">
      <button className="close" onClick={onClose} aria-label="Close details"><X aria-hidden="true" /></button>
      <BackTo name={back} onClick={onClose} />
      <h2 id="part-title">{part.name}</h2>
      <p className="detail-type" style={toneOf({ series: part.rarity, rarity: part.rarity ?? "Common" })}>{part.rarity && <b className="rarity">{part.rarity}</b>}{part.type}</p>
      {part.description && <p className="detail-text">{part.description}</p>}
    </div>
  </Modal>;
}
