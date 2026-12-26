"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowLeft, Bookmark, Check, Heart, Plus } from "lucide-react";
import type { CosmeticModel, CosmeticType, ShopEntry, ShopPart } from "../../lib/api/client";

export type View = "Home" | "Shop" | "Items" | "Locker" | "Ask" | "News" | "About" | "Settings";
export type LockerTab = "Owned" | "Wishlist" | "Favorites" | "For you";

/** Everything a view needs to read state and act on a cosmetic. */
export type Hub = {
  items: CosmeticModel[];
  loading: boolean;
  source: string;
  owned: Set<string>;
  favorites: Set<string>;
  watchlist: Set<string>;
  go: (view: View) => void;
  search: (term: string) => void;
  open: (item: CosmeticModel) => void;
  openOffer: (offer: ShopEntry) => void;
  openPart: (part: ShopPart, offer: ShopEntry) => void;
  toggleOwn: (item: CosmeticModel) => void;
  toggleFavorite: (item: CosmeticModel) => void;
  toggleWatch: (item: CosmeticModel) => void;
};

/** The buttons on the Cosmetics page. Small, related types share one. */
export const CATEGORIES: Array<{ name: string; help: string; types: CosmeticType[] }> = [
  { name: "Outfits", help: "Also called skins. What your character wears.", types: ["Outfit"] },
  { name: "Back Blings", help: "Worn on your character's back.", types: ["Back Bling"] },
  { name: "Pickaxes", help: "The tool you swing to collect materials.", types: ["Pickaxe"] },
  { name: "Gliders", help: "What you ride down to the island.", types: ["Glider"] },
  { name: "Emotes", help: "Dances and gestures.", types: ["Emote"] },
  { name: "Wraps", help: "Patterns for weapons and vehicles.", types: ["Wrap"] },
  { name: "Shoes", help: "Also called kicks. They go with your outfit.", types: ["Shoes"] },
  { name: "Sidekicks", help: "Companions that follow you around.", types: ["Sidekick"] },
  { name: "Pets", help: "Small animals that ride on your back.", types: ["Pet"] },
  { name: "Music", help: "Songs to play, and music for the lobby.", types: ["Jam Track", "Lobby Music"] },
  { name: "Instruments", help: "Guitars, drums, microphones and more.", types: ["Guitar", "Bass", "Drums", "Keytar", "Microphone"] },
  { name: "Cars", help: "The car itself.", types: ["Car"] },
  { name: "Car parts", help: "Decals, wheels, boosts and trails for your car.", types: ["Car Decal", "Wheels", "Boost", "Drift Trail"] },
  { name: "Contrails", help: "The trail you leave while falling to the island.", types: ["Contrail"] },
  { name: "Auras", help: "Effects that surround your character.", types: ["Aura"] },
  { name: "Sprays", help: "Pictures you can spray on walls.", types: ["Spray"] },
  { name: "Emoticons", help: "Small pictures that pop up over your head.", types: ["Emoticon"] },
  { name: "Loading screens", help: "The picture you see while a match loads.", types: ["Loading Screen"] },
  { name: "Banners", help: "The badge next to your name.", types: ["Banner"] },
  { name: "Toys", help: "Things to throw and play with.", types: ["Toy"] },
  { name: "LEGO", help: "Builds and decorations for LEGO Fortnite.", types: ["LEGO Build", "LEGO Decor"] },
];
export const ALL_HELP = "They change how you look, not how strong you are.";
export const CATEGORY_OF = new Map(CATEGORIES.flatMap(({ name, types }) => types.map((type) => [type, name] as const)));
/** What most people mean by "cosmetics". Home sticks to these, so new car decals don't push out new skins. */
export const isMainType = (item: CosmeticModel) => ["Outfit", "Back Bling", "Pickaxe", "Glider", "Emote", "Wrap"].includes(item.type);

const TONES: Record<string, string> = { Common: "#9aa39d", Uncommon: "#4fdc7c", Rare: "#35a8ff", Epic: "#b45cff", Legendary: "#ff9a3d", "Marvel Series": "#ff4d62" };
const SERIES_TONES: Array<[string, string]> = [["marvel", "#ff4d62"], ["dc ", "#5b8cff"], ["star wars", "#4d7bd9"], ["icon", "#22c9d6"], ["gaming legends", "#7a6bff"], ["crew", "#ff7a45"], ["golden", "#f0b429"], ["frozen", "#7fd0f5"], ["lava", "#ff6a3d"], ["slurp", "#1fd1c1"], ["dark", "#e043c4"], ["shadow", "#8f93a8"]];
export const toneOf = (item: { series: string | null; rarity: string }) => {
  const series = item.series?.toLowerCase();
  return { "--tone": SERIES_TONES.find(([name]) => series?.includes(name))?.[1] ?? TONES[item.rarity] ?? "#b45cff" } as CSSProperties;
};
/** Series items show their series, as they do in the game. The feed shouts some of the names. */
export const rarityLabel = (item: CosmeticModel) => item.series ? item.series.replace(/\b[A-Z]{3,}\b/g, (word) => word[0] + word.slice(1).toLowerCase()) : item.unrated ? "" : item.rarity;

/** Cosmetic artwork, with the fox standing in when a remote image is missing. */
export function Art({ src, alt, eager = false }: { src: string; alt: string; eager?: boolean }) {
  const [failedSrc, setFailedSrc] = useState("");
  const [loadedSrc, setLoadedSrc] = useState("");
  if (failedSrc === src) return <img className="fox art-missing" src="/neko-fox.png" alt={alt} />;
  return <img className={loadedSrc === src ? undefined : "art-wait"} src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" draggable={false} onLoad={() => setLoadedSrc(src)} onError={() => setFailedSrc(src)} />;
}

/** One main action, plus the one extra that makes sense: love what you own, save what you don't. */
export function ItemActions({ item, hub, large = false }: { item: CosmeticModel; hub: Hub; large?: boolean }) {
  const owned = hub.owned.has(item.id);
  const favorite = hub.favorites.has(item.id);
  const saved = hub.watchlist.has(item.id);
  return <div className={large ? "item-actions is-large" : "item-actions"}>
    <button className="own" aria-pressed={owned} aria-label={owned ? `You own ${item.name}. Remove it from your locker` : `I own ${item.name}`} onClick={() => hub.toggleOwn(item)}>{owned ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}{owned ? "Owned" : "I own this"}</button>
    {owned || favorite
      ? <button className="extra" aria-pressed={favorite} aria-label={favorite ? `Remove ${item.name} from favorites` : `Add ${item.name} to favorites`} title="Favorite" onClick={() => hub.toggleFavorite(item)}><Heart aria-hidden="true" />{large && (favorite ? "Favorited" : "Favorite")}</button>
      : <button className="extra" aria-pressed={saved} aria-label={saved ? `Remove ${item.name} from your wishlist` : `Add ${item.name} to your wishlist`} title="Wishlist" onClick={() => hub.toggleWatch(item)}><Bookmark aria-hidden="true" />{large && (saved ? "On wishlist" : "Add to wishlist")}</button>}
  </div>;
}

export function ItemCard({ item, hub, note }: { item: CosmeticModel; hub: Hub; note?: string }) {
  return <article className="card" style={toneOf(item)}>
    <button className="card-open" onClick={() => hub.open(item)} aria-label={`See details for ${item.name}`}>
      <span className="card-art"><Art src={item.imageUrl} alt="" /></span>
      <span className="card-copy">
        <span className="card-name">{item.name}</span>
        <span className="card-type">{note ?? item.type}</span>
      </span>
    </button>
    <ItemActions item={item} hub={hub} />
  </article>;
}

export function CardGrid({ items, hub, notes }: { items: CosmeticModel[]; hub: Hub; notes?: Map<string, string> }) {
  return <div className="grid">{items.map((item) => <ItemCard key={item.id} item={item} hub={hub} note={notes?.get(item.id)} />)}</div>;
}

export function LoadingGrid({ count, note = "Loading items..." }: { count: number; note?: string }) {
  return <div role="status">
    <p className="loading-note">{note}</p>
    <div className="grid" aria-hidden="true">{Array.from({ length: count }, (_, index) => <i className="ghost" key={index} />)}</div>
  </div>;
}

export function Empty({ title, children, action, onAction }: { title: string; children: ReactNode; action?: string; onAction?: () => void }) {
  return <div className="empty"><img className="fox" src="/neko-fox.png" alt="" /><h2>{title}</h2><p>{children}</p>{action && <button className="btn primary" onClick={onAction}>{action}</button>}</div>;
}

export function PageHead({ title, children, aside }: { title: string; children?: ReactNode; aside?: ReactNode }) {
  return <header className="page-head"><div><h1>{title}</h1>{children && <p>{children}</p>}</div>{aside}</header>;
}

/** Overlay that traps focus, closes on Escape and restores focus afterwards. */
/** Shown when a pop-up was opened from another one, to say where closing it leads. */
export function BackTo({ name, onClick }: { name?: string; onClick: () => void }) {
  return name ? <button className="back" onClick={onClick}><ArrowLeft aria-hidden="true" /><span>Back to {name}</span></button> : null;
}

export function Modal({ className, labelledBy, role = "dialog", onClose, children }: { className: string; labelledBy: string; role?: "dialog" | "alertdialog"; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = panel.current;
    node?.focus();
    document.documentElement.classList.add("is-locked");
    const onKey = (event: KeyboardEvent) => {
      // Pop-ups can sit on top of each other. Only the top one listens.
      if ([...document.querySelectorAll(".modal-panel")].at(-1) !== node) return;
      if (event.key === "Escape") { close.current(); return; }
      if (event.key !== "Tab" || !node) return;
      const stops = node.querySelectorAll<HTMLElement>("button, a[href], input, select");
      if (!stops.length) return;
      const first = stops[0];
      const last = stops[stops.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === node)) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (!document.querySelector(".modal")) document.documentElement.classList.remove("is-locked");
      previous?.focus();
    };
  }, []);
  return <div className="modal">
    <button className="modal-backdrop" onClick={onClose} aria-label="Close" tabIndex={-1} />
    <div ref={panel} className={`modal-panel ${className}`} role={role} aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1}>{children}</div>
  </div>;
}
