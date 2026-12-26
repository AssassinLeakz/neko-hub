"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BotMessageSquare, CheckCircle2, House, Info, LayoutGrid, Newspaper, Search, Settings as SettingsIcon, Shirt, Store, type LucideIcon } from "lucide-react";
import { api, type CollectionModel, type CosmeticModel, type NewsModel, type ShopEntry, type ShopPart } from "../lib/api/client";
import { CATEGORY_OF, type Hub, type LockerTab, type View } from "./components/ui";
import { AboutView } from "./components/about";
import { AskView, useAsk } from "./components/ask";
import { OfferDetail, PartDetail, ShopView, type ShopState } from "./components/shop";
import { HomeView, ItemDetail, ItemsView, LockerView, NewsView, SettingsView, type Settings } from "./components/views";

const PAGE_SIZE = 48;
const LOAD_SIZE = 480;
const REFRESH_MS = 5 * 60 * 1000;
const NAV: Array<{ name: View; label: string; Icon: LucideIcon }> = [
  { name: "Home", label: "Home", Icon: House },
  { name: "Shop", label: "Item Shop", Icon: Store },
  { name: "Items", label: "Cosmetics", Icon: LayoutGrid },
  { name: "Locker", label: "My locker", Icon: Shirt },
  { name: "Ask", label: "Ask AI", Icon: BotMessageSquare },
  { name: "News", label: "News", Icon: Newspaper },
];
const SIDE_NAV: typeof NAV = [
  { name: "About", label: "About", Icon: Info },
  { name: "Settings", label: "Settings", Icon: SettingsIcon },
];
const RARITY_ORDER = ["Legendary", "Marvel Series", "Epic", "Rare", "Uncommon", "Common"];

/** An open pop-up. Opening one from another stacks them, so closing it returns to the one before. */
type Opened = { key: string; name: string } & ({ item: CosmeticModel } | { offer: ShopEntry; part?: ShopPart });

export default function Home() {
  const [active, setActive] = useState<View>("Home");
  const [items, setItems] = useState<CosmeticModel[]>([]);
  const [totalItems, setTotalItems] = useState(0);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const loadSequence = useRef(0);
  const loadedSignature = useRef("");
  const [shop, setShop] = useState<ShopState>({ shop: null, failed: false });
  const [collection, setCollection] = useState<CollectionModel | null>(null);
  const [watchlist, setWatchlist] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [sort, setSort] = useState("Newest");
  const [opened, setOpened] = useState<Opened[]>([]);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(0);
  const [source, setSource] = useState("Connecting");
  const [news, setNews] = useState<NewsModel[]>([]);
  const [newsSection, setNewsSection] = useState("All");
  const [lockerTab, setLockerTab] = useState<LockerTab>("Owned");
  const [settings, setSettings] = useState<Settings>({ reducedMotion: false, liveUpdates: true });

  const load = async (quiet = false) => {
    const sequence = ++loadSequence.current;
    if (!quiet) setLoading(true);
    try {
      const first = await api.cosmetics.list({ page: 1, pageSize: LOAD_SIZE, sort: "newest" });
      if (sequence !== loadSequence.current) return;
      const fallback = first.meta.source === "fallback";
      // A background check must never replace live data with samples, or redraw when nothing is new.
      const signature = `${first.meta.total}:${first.data[0]?.id ?? ""}`;
      if (quiet && (fallback || signature === loadedSignature.current)) return;
      if (!quiet) { setItems(first.data); setTotalItems(first.meta.total); setLoading(false); }
      setSource(fallback ? "Offline sample data" : "Live Fortnite data");
      if (fallback) return;

      let all = first.data;
      const lastPage = Math.ceil(first.meta.total / LOAD_SIZE);
      for (let startPage = 2; startPage <= lastPage; startPage += 6) {
        const pageNumbers = Array.from({ length: Math.min(6, lastPage - startPage + 1) }, (_, index) => startPage + index);
        const pages = await Promise.all(pageNumbers.map((page) => api.cosmetics.list({ page, pageSize: LOAD_SIZE, sort: "newest" })));
        if (sequence !== loadSequence.current) return;
        if (pages.some((page) => page.meta.source === "fallback")) return;
        all = [...all, ...pages.flatMap((page) => page.data)];
        if (!quiet) setItems(all);
      }
      if (quiet) { setItems(all); setTotalItems(first.meta.total); }
      loadedSignature.current = signature;
    } catch {
      if (sequence === loadSequence.current) setLoading(false);
    }
  };
  const loadFeeds = async () => {
    await Promise.all([
      api.shop.get().catch(() => null).then((shop) => setShop((current) => ({ shop: shop ?? current.shop, failed: !shop }))),
      api.news.list().catch(() => null).then((result) => { if (result?.data.length) setNews(result.data); }),
    ]);
  };
  const refresh = useRef(() => {});
  useEffect(() => { refresh.current = () => { if (!loading) void load(true); void loadFeeds(); }; });

  useEffect(() => {
    const bootstrap = async () => {
      await Promise.resolve();
      await Promise.all([load(), loadFeeds(), api.collections.get().then((result) => setCollection(result.data))]);
    };
    void bootstrap();
  }, []);

  useEffect(() => {
    if (!settings.liveUpdates) return;
    const timer = window.setInterval(() => { if (!document.hidden) refresh.current(); }, REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [settings.liveUpdates]);

  const owned = useMemo(() => new Set(collection?.items.filter((item) => item.owned).map((item) => item.cosmeticId) ?? []), [collection]);
  const favorites = useMemo(() => new Set(collection?.items.filter((item) => item.favorite).map((item) => item.cosmeticId) ?? []), [collection]);
  const found = useMemo(() => {
    const term = submittedQuery.trim().toLowerCase();
    return term ? items.filter((item) => `${item.name} ${item.description} ${item.type} ${item.rarity} ${item.introduced} ${item.tags.join(" ")}`.toLowerCase().includes(term)) : items;
  }, [items, submittedQuery]);
  const counts = useMemo(() => {
    const result: Record<string, number> = { All: submittedQuery ? found.length : totalItems };
    for (const item of found) {
      const name = CATEGORY_OF.get(item.type) ?? "";
      result[name] = (result[name] ?? 0) + 1;
    }
    return result;
  }, [found, submittedQuery, totalItems]);
  const filtered = useMemo(() => {
    const list = category === "All" ? [...found] : found.filter((item) => CATEGORY_OF.get(item.type) === category);
    if (sort === "Name (Z-A)") list.sort((a, b) => b.name.localeCompare(a.name));
    if (sort === "Name (A-Z)") list.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "Newest") list.sort((a, b) => {
      const aAdded = a.addedAt ? Date.parse(a.addedAt) : 0;
      const bAdded = b.addedAt ? Date.parse(b.addedAt) : 0;
      if (aAdded !== bAdded) return bAdded - aAdded;
      const seasonOrder = (b.introducedOrder ?? -1) - (a.introducedOrder ?? -1);
      return seasonOrder || a.name.localeCompare(b.name);
    });
    if (sort === "Oldest") list.sort((a, b) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt));
    if (sort === "Rarity") list.sort((a, b) => RARITY_ORDER.indexOf(a.rarity) - RARITY_ORDER.indexOf(b.rarity));
    return list;
  }, [found, category, sort]);
  const notify = (message: string) => {
    window.clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  };
  const mutate = async (item: CosmeticModel, action: "own" | "unown" | "favorite" | "unfavorite") => {
    const result = await api.collections.mutate(item.id, action);
    setCollection(result.data);
    notify(action === "own" ? `${item.name} added to your locker` : action === "unown" ? `${item.name} removed from your locker` : action === "favorite" ? `${item.name} added to favorites` : `${item.name} removed from favorites`);
  };
  const go = (view: View) => {
    if (view === "Items") { setCategory("All"); setSort("Newest"); }
    setQuery("");
    setSubmittedQuery("");
    setVisibleCount(PAGE_SIZE);
    setOpened([]);
    setActive(view);
    window.scrollTo({ top: 0 });
  };
  const search = (term: string) => {
    // Moving to a page clears the old search, so the new one is set afterwards.
    go("Items");
    setQuery(term);
    setSubmittedQuery(term);
  };
  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    search(query);
  };

  // Something already open is returned to instead of being opened twice.
  const show = (next: Opened) => setOpened((stack) => {
    const index = stack.findIndex(({ key }) => key === next.key);
    return index < 0 ? [...stack, next] : stack.slice(0, index + 1);
  });
  const closeTop = () => setOpened((stack) => stack.slice(0, -1));

  const hub: Hub = {
    items, loading, source, owned, favorites, watchlist, go, search,
    open: (item) => show({ key: item.id, name: item.name, item }),
    openOffer: (offer) => show({ key: offer.id, name: offer.name, offer }),
    openPart: (part, offer) => show({ key: `${offer.id}/${part.type}/${part.name}`, name: part.name, offer, part }),
    toggleOwn: (item) => {
      // Something you now own no longer belongs on the list of things you want.
      if (!owned.has(item.id)) setWatchlist((current) => { const next = new Set(current); next.delete(item.id); return next; });
      void mutate(item, owned.has(item.id) ? "unown" : "own");
    },
    toggleFavorite: (item) => void mutate(item, favorites.has(item.id) ? "unfavorite" : "favorite"),
    toggleWatch: (item) => {
      setWatchlist((current) => { const next = new Set(current); if (next.has(item.id)) next.delete(item.id); else next.add(item.id); return next; });
      notify(watchlist.has(item.id) ? `${item.name} removed from your wishlist` : `${item.name} added to your wishlist`);
    },
  };

  const chat = useAsk(() => {
    const pick = (ids: Set<string>) => items.filter((item) => ids.has(item.id)).slice(0, 300).map((item) => `${item.name} (${item.type})`);
    return { owned: pick(owned), favorites: pick(favorites), watchlist: pick(watchlist) };
  });
  const navButton = ({ name, label, Icon }: typeof NAV[number]) => <button key={name} aria-current={active === name ? "page" : undefined} onClick={() => go(name)}><Icon aria-hidden="true" /><span>{label}</span></button>;

  return <div className={settings.reducedMotion ? "app reduce-motion" : "app"}>
    <header className="top"><div className="top-row">
      <button className="brand" onClick={() => go("Home")} aria-label="Neko Hub home"><img className="fox" src="/neko-fox.png" alt="" /><strong>NEKO HUB</strong></button>
      <nav className="tabs" aria-label="Main">{NAV.map(navButton)}</nav>
      <form className="search" role="search" onSubmit={submitSearch}><Search aria-hidden="true" /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Search cosmetics" placeholder="Search cosmetics" /></form>
      <nav className="side-nav" aria-label="More">{SIDE_NAV.map(navButton)}</nav>
    </div></header>

    <main className="content" key={active}>
      {active === "Home" && <HomeView hub={hub} shop={shop} news={news} />}
      {active === "Shop" && <ShopView state={shop} hub={hub} />}
      {active === "Items" && <ItemsView hub={hub} list={filtered} total={totalItems} counts={counts} category={category} sort={sort} submittedQuery={submittedQuery} visibleCount={visibleCount}
        onCategory={(next) => { setCategory(next); setVisibleCount(PAGE_SIZE); }} onSort={(next) => { setSort(next); setVisibleCount(PAGE_SIZE); }}
        onClearSearch={() => { setQuery(""); setSubmittedQuery(""); setVisibleCount(PAGE_SIZE); }} onMore={() => setVisibleCount((count) => count + PAGE_SIZE)} />}
      {active === "Locker" && <LockerView hub={hub} tab={lockerTab} onTab={setLockerTab} />}
      {active === "Ask" && <AskView chat={chat} />}
      {active === "News" && <NewsView news={news} section={newsSection} onSection={setNewsSection} />}
      {active === "About" && <AboutView />}
      {active === "Settings" && <SettingsView hub={hub} settings={settings} onToggle={(key) => setSettings((current) => ({ ...current, [key]: !current[key] }))} onRefresh={() => { void load(); void loadFeeds(); notify("Getting the latest Fortnite data"); }} />}
    </main>
    <footer className="foot"><button onClick={() => go("About")}>About</button><i aria-hidden="true">|</i><button type="button">Privacy</button></footer>

    <nav className="dock" aria-label="Main, mobile">{NAV.map(navButton)}</nav>

    {opened.map((open, index) => {
      const back = opened[index - 1]?.name;
      if ("item" in open) return <ItemDetail key={open.key} item={open.item} hub={hub} shop={shop} back={back} onClose={closeTop} />;
      if (open.part) return <PartDetail key={open.key} part={open.part} entry={open.offer} back={back} onClose={closeTop} />;
      return <OfferDetail key={open.key} entry={open.offer} hub={hub} back={back} onClose={closeTop} />;
    })}

    <div className="toast-slot" role="status">{toast && <p className="toast" key={toast}><CheckCircle2 aria-hidden="true" /> {toast}</p>}</div>
  </div>;
}
