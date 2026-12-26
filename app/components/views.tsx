"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowRight, Bookmark, RefreshCw, Search, Shirt, X } from "lucide-react";
import { api, type CosmeticModel, type NewsModel, type StyleGroup } from "../../lib/api/client";
import { OfferGrid, Price, type ShopState } from "./shop";
import { Art, BackTo, CardGrid, Empty, ItemActions, LoadingGrid, Modal, PageHead, ALL_HELP, CATEGORIES, CATEGORY_OF, isMainType, rarityLabel, toneOf, type Hub, type LockerTab } from "./ui";

export type Settings = { reducedMotion: boolean; liveUpdates: boolean };

function Section({ title, link, onLink, children }: { title: string; link: string; onLink: () => void; children: ReactNode }) {
  return <section className="home-section"><header className="section-head"><h2>{title}</h2><button className="link" onClick={onLink}>{link} <ArrowRight aria-hidden="true" /></button></header>{children}</section>;
}

const CYCLE_MS = 5_000;

function Hero({ hub }: { hub: Hub }) {
  const picks = hub.items.filter((item) => item.type === "Outfit").slice(0, 5);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const item = picks[index] ?? picks[0];
  // Moves on by itself. It waits while you point at it, have a pop-up open, or have animation turned off.
  useEffect(() => {
    if (paused || picks.length < 2) return;
    const timer = window.setInterval(() => {
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector(".reduce-motion, .modal");
      if (!still && !document.hidden) setIndex((index + 1) % picks.length);
    }, CYCLE_MS);
    return () => window.clearInterval(timer);
  }, [index, paused, picks.length]);
  return <section className="hero">
    <div className="hero-copy">
      <h1>Your Fortnite cosmetics, all in one place</h1>
      <p>See today&apos;s shop. Track what you own. Save what you want.</p>
      <div className="actions">
        <button className="btn primary" onClick={() => hub.go("Shop")}>See today&apos;s shop</button>
        <button className="btn" onClick={() => hub.go("Items")}>Browse cosmetics</button>
      </div>
    </div>
    <div className="hero-figure" style={item ? toneOf(item) : undefined} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={(event) => { if (event.target.matches(":focus-visible")) setPaused(true); }} onBlur={() => setPaused(false)}>
      {item ? <>
        <button key={item.id} className="hero-art" onClick={() => hub.open(item)} aria-label={`See details for ${item.name}`}><Art src={item.imageUrl} alt="" eager /></button>
        <span className="hero-label"><span>
          <svg className="flame" viewBox="0 0 24 28" aria-hidden="true">
            <path className="flame-outer" d="M12.6 0c.8 4.600 7.900 8.200 7.900 16.300C20.500 22.800 16.700 27 12 27s-8.500-3.900-8.500-9.800c0-4 2.200-6.700 3.700-9.300.6 1.700 1.300 2.800 2.500 3.600C9.500 7.200 10.300 3.200 12.600 0Z" />
            <path className="flame-inner" d="M12.300 12.500c.5 2.700 4.200 4.300 4.200 8.300 0 3.200-2 5.200-4.500 5.200s-4.500-1.900-4.500-4.800c0-2 1-3.300 1.900-4.500.4.9.8 1.400 1.400 1.700-.1-2.200.3-4.200 1.500-5.900Z" />
          </svg>
          Hottest Today
        </span></span>
        <div className="hero-bar">
          <p><strong>{item.name}</strong><span>New outfit</span></p>
          <div>{picks.map((pick, pickIndex) => <button key={pick.id} aria-pressed={pick === item} aria-label={`Show ${pick.name}`} onClick={() => setIndex(pickIndex)}><Art src={pick.imageUrl} alt="" eager /></button>)}</div>
        </div>
      </> : <img className="fox hero-fox" src="/neko-fox.png" alt="" />}
    </div>
  </section>;
}

const STEPS = [
  { Icon: Search, title: "Find an item", text: "Search by name or browse the shop." },
  { Icon: Shirt, title: "Tap \"I own this\"", text: "It goes into My locker." },
  { Icon: Bookmark, title: "Tap the bookmark", text: "It goes on your wishlist." },
];

export function HomeView({ hub, shop, news }: { hub: Hub; shop: ShopState; news: NewsModel[] }) {
  return <>
    <Hero hub={hub} />
    <ol className="steps" aria-label="How it works">{STEPS.map(({ Icon, title, text }) => <li key={title}><Icon aria-hidden="true" /><div><h2>{title}</h2><p>{text}</p></div></li>)}</ol>
    {shop.shop && <Section title="In the shop today" link="See the full shop" onLink={() => hub.go("Shop")}><OfferGrid entries={shop.shop.entries.filter((entry) => entry.kind === "Bundle").slice(0, 3)} hub={hub} /></Section>}
    <Section title="Newest items" link="See all cosmetics" onLink={() => hub.go("Items")}>
      {hub.loading ? <LoadingGrid count={7} /> : hub.items.length ? <CardGrid items={hub.items.filter(isMainType).slice(0, 7)} hub={hub} /> : <Empty title="The items didn't load">Open Settings and choose Refresh now to try again.</Empty>}
    </Section>
    {news.length > 0 && <Section title="Latest news" link="See all news" onLink={() => hub.go("News")}><NewsGrid stories={news.slice(0, 3)} /></Section>}
  </>;
}

type ItemsProps = {
  hub: Hub; list: CosmeticModel[]; total: number; counts: Record<string, number>; category: string; sort: string; submittedQuery: string; visibleCount: number;
  onCategory: (category: string) => void; onSort: (sort: string) => void; onClearSearch: () => void; onMore: () => void;
};

export function ItemsView({ hub, list, total, counts, category, sort, submittedQuery, visibleCount, onCategory, onSort, onClearSearch, onMore }: ItemsProps) {
  const loadingRest = hub.items.length < total;
  return <>
    <PageHead title="Cosmetics">Every skin, emote and more in Fortnite.</PageHead>
    <div className="tools">
      <div className="chips" role="group" aria-label="Item type">{["All", ...CATEGORIES.map(({ name }) => name)].map((name) => <button key={name} aria-pressed={category === name} onClick={() => onCategory(name)}>{name}</button>)}</div>
      <label className="sort">Sort by <select value={sort} onChange={(event) => onSort(event.target.value)}><option value="Newest">Newest first</option><option value="Oldest">Oldest first</option><option value="Name (A-Z)">Name, A to Z</option><option value="Name (Z-A)">Name, Z to A</option><option value="Rarity">Rarity</option></select></label>
    </div>
    <div className="result-note" role="status">
      <p>{submittedQuery ? <><b>{(counts[category] ?? 0).toLocaleString()}</b> {counts[category] === 1 ? "result" : "results"} for <b>&quot;{submittedQuery}&quot;</b></> : <><b>{(counts[category] ?? 0).toLocaleString()}</b> items. {CATEGORIES.find(({ name }) => name === category)?.help ?? ALL_HELP}</>}</p>
      {submittedQuery && <button className="link" onClick={onClearSearch}><X aria-hidden="true" /> Clear search</button>}
    </div>
    {hub.loading ? <LoadingGrid count={10} /> : list.length ? <CardGrid items={list.slice(0, visibleCount)} hub={hub} /> : <Empty title="No items found" action={submittedQuery ? "Clear search" : undefined} onAction={onClearSearch}>Check the spelling or try a shorter word.</Empty>}
    {!hub.loading && (visibleCount < list.length || loadingRest) && <div className="more">
      {visibleCount < list.length && <button className="btn" onClick={onMore}>Show more items</button>}
      {loadingRest && <small>Still loading: {hub.items.length.toLocaleString()} of {total.toLocaleString()} items</small>}
    </div>}
  </>;
}

const LOCKER_HELP: Record<LockerTab, string> = {
  Owned: "Items you have.", Wishlist: "Items you want.", Favorites: "Items you like most.", "For you": "Items that match what you own or want.",
};
const LOCKER_EMPTY: Record<LockerTab, { title: string; text: string }> = {
  Owned: { title: "Your locker is empty", text: "Tap \"I own this\" on any item to add it here." },
  Wishlist: { title: "Your wishlist is empty", text: "Tap the bookmark on any item to add it here." },
  Favorites: { title: "No favorites yet", text: "Tap the heart on an item you own to add it here." },
  "For you": { title: "No suggestions yet", text: "Add a few items to your locker or wishlist first." },
};

export function LockerView({ hub, tab, onTab }: { hub: Hub; tab: LockerTab; onTab: (tab: LockerTab) => void }) {
  const lists = useMemo(() => {
    const liked = new Map<string, string>();
    for (const item of hub.items) if (item.set && !liked.has(item.set) && (hub.owned.has(item.id) || hub.watchlist.has(item.id) || hub.favorites.has(item.id))) liked.set(item.set, item.name);
    return {
      liked,
      Owned: hub.items.filter((item) => hub.owned.has(item.id)),
      Wishlist: hub.items.filter((item) => hub.watchlist.has(item.id)),
      Favorites: hub.items.filter((item) => hub.favorites.has(item.id)),
      "For you": hub.items.filter((item) => item.set && liked.has(item.set) && !hub.owned.has(item.id) && !hub.watchlist.has(item.id) && !hub.favorites.has(item.id)).slice(0, 24),
    };
  }, [hub.items, hub.owned, hub.watchlist, hub.favorites]);
  const list = lists[tab];
  const notes = tab === "For you" ? new Map(list.map((item) => [item.id, `Same set as ${lists.liked.get(item.set ?? "")}`])) : undefined;
  return <>
    <PageHead title="My locker">{LOCKER_HELP[tab]}</PageHead>
    <div className="tools"><div className="chips" role="group" aria-label="Show">{(["Owned", "Wishlist", "Favorites", "For you"] as const).map((name) => <button key={name} aria-pressed={tab === name} onClick={() => onTab(name)}>{name}{name !== "For you" && <b>{lists[name].length}</b>}</button>)}</div></div>
    {tab === "Owned" && list.length > 0 && <dl className="progress" aria-label="Owned by type">{CATEGORIES.map(({ name }) => ({ name, count: list.filter((item) => CATEGORY_OF.get(item.type) === name).length })).filter(({ count }) => count > 0).map(({ name, count }) => <div key={name}><dt>{name}</dt><dd>{count}</dd></div>)}</dl>}
    {hub.loading ? <LoadingGrid count={5} /> : list.length ? <CardGrid items={list} hub={hub} notes={notes} />
      : <Empty title={LOCKER_EMPTY[tab].title} action="Browse cosmetics" onAction={() => hub.go("Items")}>{LOCKER_EMPTY[tab].text}</Empty>}
  </>;
}

/** Adds the year to anything that isn't from this year, so old posts don't look new. */
function newsDate(value: string) {
  const date = new Date(value);
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year });
}

function NewsGrid({ stories }: { stories: NewsModel[] }) {
  return <div className="news">{stories.map((item) => <article key={item.id}>
    <div className="news-art"><Art src={item.imageUrl} alt="" /></div>
    <div className="news-copy"><small>{item.section}, {newsDate(item.date)}</small><h3>{item.title}</h3><p>{item.body}</p></div>
  </article>)}</div>;
}

export function NewsView({ news, section, onSection }: { news: NewsModel[]; section: string; onSection: (section: string) => void }) {
  const stories = news.filter((item) => section === "All" || item.section === section);
  return <>
    <PageHead title="News">What&apos;s happening in Fortnite right now.</PageHead>
    <div className="tools"><div className="chips" role="group" aria-label="Game mode">{["All", ...new Set(news.map((item) => item.section))].map((name) => <button key={name} aria-pressed={section === name} onClick={() => onSection(name)}>{name}</button>)}</div></div>
    {stories.length ? <NewsGrid stories={stories} />
      : <Empty title={news.length ? "No news here right now" : "The news didn't load"}>{news.length ? "Choose another game mode to see its news." : "Reload the page to try again."}</Empty>}
  </>;
}

const PREFERENCES: Array<{ key: keyof Settings; label: string; help: string }> = [
  { key: "reducedMotion", label: "Less animation", help: "Turn off all movement" },
  { key: "liveUpdates", label: "Update automatically", help: "Check for new items every 5 minutes" },
];

export function SettingsView({ hub, settings, onToggle, onRefresh }: { hub: Hub; settings: Settings; onToggle: (key: keyof Settings) => void; onRefresh: () => void }) {
  return <>
    <PageHead title="Settings" />
    <div className="settings">
      <section className="panel"><h2>Display and updates</h2>{PREFERENCES.map(({ key, label, help }) => <label className="switch" key={key}><span><b>{label}</b><small>{help}</small></span><input type="checkbox" role="switch" aria-label={label} checked={settings[key]} onChange={() => onToggle(key)} /><i aria-hidden="true" /></label>)}</section>
      <section className="panel"><h2>Fortnite data</h2>
        <p className="source"><i data-live={hub.source === "Live Fortnite data"} /> {hub.source}</p>
        <p>{hub.items.length.toLocaleString()} items loaded.</p>
        <button className="btn" onClick={onRefresh}><RefreshCw aria-hidden="true" /> Refresh now</button>
      </section>
    </div>
  </>;
}

export function ItemDetail({ item, hub, shop, back, onClose }: { item: CosmeticModel; hub: Hub; shop: ShopState; back?: string; onClose: () => void }) {
  const [styles, setStyles] = useState<StyleGroup[]>([]);
  const [preview, setPreview] = useState<{ key: string; name: string; imageUrl: string } | null>(null);
  useEffect(() => {
    let open = true;
    api.cosmetics.styles(item.id).then((groups) => { if (open) setStyles(groups); }).catch(() => {});
    return () => { open = false; };
  }, [item.id]);
  const offers = shop.shop?.entries.filter((entry) => entry.cosmeticIds.includes(item.id)) ?? [];
  const offer = offers.find((entry) => entry.kind !== "Bundle") ?? offers[0];
  return <Modal className="detail" labelledBy="detail-title" onClose={onClose}>
    <div className={item.type === "Outfit" ? "detail-art is-bust" : "detail-art"} style={toneOf(item)}>
      <Art src={preview?.imageUrl ?? item.imageUrl} alt={preview ? `${item.name}, ${preview.name} style` : item.name} eager />
    </div>
    <div className="detail-copy" style={toneOf(item)}>
      <button className="close" onClick={onClose} aria-label="Close details"><X aria-hidden="true" /></button>
      <BackTo name={back} onClick={onClose} />
      <h2 id="detail-title">{item.name}</h2>
      <p className="detail-type">{rarityLabel(item) && <b className="rarity">{rarityLabel(item)}</b>}{item.type}</p>
      <p className="detail-text">{item.description}</p>
      <ItemActions item={item} hub={hub} large />
      {offer && <button className="in-shop" onClick={() => hub.openOffer(offer)}><span>In the shop today{offer.kind === "Bundle" && ", in a bundle"}</span><Price entry={offer} /><ArrowRight aria-hidden="true" /></button>}
      {styles.length > 0 && <section><h3>Styles</h3>{styles.map((group, groupIndex) => <div className="style-group" key={groupIndex} role="group" aria-label={group.name}>
        <h4>{group.name}</h4>
        <div className="styles">{group.options.map((option, index) => {
          const key = `${groupIndex}-${index}`;
          return <button key={key} aria-pressed={preview?.key === key} onClick={() => setPreview(preview?.key === key ? null : { key, ...option })}><Art src={option.imageUrl} alt="" /><span>{option.name}</span></button>;
        })}</div>
      </div>)}</section>}
      <section><h3>Tags</h3><div className="tags">
        {item.set && <button onClick={() => hub.search(item.set ?? "")}><Search aria-hidden="true" />{item.set} set</button>}
        {item.series && <button onClick={() => hub.search(item.series ?? "")}><Search aria-hidden="true" />{rarityLabel(item)}</button>}
        {!item.series && !item.unrated && <span>{item.rarity}</span>}
        <span>{item.type}</span>
        {item.introduced !== "Unknown" && <span>{item.introduced}</span>}
      </div></section>
    </div>
  </Modal>;
}
