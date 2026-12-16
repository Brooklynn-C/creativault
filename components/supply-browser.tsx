"use client";

import { useMemo, useState, useTransition } from "react";
import { categories, palette, type Product } from "@/lib/catalog";
import type { Folder } from "@/lib/data";
import { addToLibrary, removeOne, setColor, toggleFolder } from "@/app/actions";

type Props = {
  mode: "catalog" | "library";
  products: Product[];
  quantities: Record<string, number>;
  folders: Folder[];
};

const sorts = ["Newest", "Oldest", "A–Z", "Z–A", "Category", "Color"];
const PAGE = 48;

export default function SupplyBrowser({ mode, products, quantities: initialQty, folders: initialFolders }: Props) {
  const lib = mode === "library";
  const [qty, setQty] = useState(initialQty);
  const [folders, setFolders] = useState(initialFolders);
  const [colors, setColors] = useState<Record<string, string>>({});
  const [q, setQ] = useState("");
  const [kinds, setKinds] = useState<string[]>([]);
  const [shades, setShades] = useState<string[]>([]);
  const [choice, setChoice] = useState("");
  const [sort, setSort] = useState("Newest");
  const [limit, setLimit] = useState(PAGE);
  const [showFilters, setShowFilters] = useState(false);
  const [error, setError] = useState("");

  const list = useMemo(
    () => products
      .filter((p) => !lib || qty[p.id])
      .map((p) => (colors[p.id] && p.color ? { ...p, color: colors[p.id] } : p)),
    [products, lib, qty, colors],
  );
  const folderByName = Object.fromEntries(folders.map((f) => [f.name, f]));
  const tiles = lib ? [...categories, ...folders.map((f) => f.name)] : [...new Set(products.map((p) => p.brand))].sort();

  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    const result = list.filter((p) =>
      (!shades.length || (p.color && shades.includes(p.color))) &&
      (!kinds.length || kinds.includes(p.category)) &&
      (!choice || choice === p.brand || choice === p.category || folderByName[choice]?.items.includes(p.id)) &&
      (!term || p.name.toLowerCase().includes(term)),
    );
    const az = (a: Product, b: Product) => a.name.localeCompare(b.name);
    const rank = (p: Product) => (p.color ? palette.indexOf(p.color) : 999);
    if (sort === "Oldest") result.reverse();
    if (sort === "A–Z") result.sort(az);
    if (sort === "Z–A") result.sort((a, b) => az(b, a));
    if (sort === "Category") result.sort((a, b) => a.category.localeCompare(b.category) || az(a, b));
    if (sort === "Color") result.sort((a, b) => rank(a) - rank(b) || az(a, b));
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [list, q, kinds, shades, choice, sort, folders]);

  const filtering = !!(q || kinds.length || shades.length || choice || sort !== "Newest");
  const featured = lib
    ? (folderByName.Favorites?.items ?? []).map((id) => list.find((p) => p.id === id)).filter(Boolean).slice(0, 5) as Product[]
    : list.slice(0, 5);

  const toggle = (arr: string[], set: (v: string[]) => void, v: string) => {
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
    setChoice("");
    setLimit(PAGE);
  };

  const run = async (fn: () => Promise<void>) => {
    setError("");
    try { await fn(); } catch { setError("Couldn’t save that change. Check your connection and try again."); }
  };

  const card = (p: Product) => (
    <Supply
      key={p.id}
      p={p}
      lib={lib}
      quantity={qty[p.id] ?? 0}
      folders={folders}
      onAdd={(amount) => run(async () => {
        const n = await addToLibrary(p.id, amount);
        setQty((m) => ({ ...m, [p.id]: n }));
      })}
      onRemove={() => run(async () => {
        if (!confirm("Remove one copy from your library?")) return;
        await removeOne(p.id);
        setQty((m) => {
          const next = { ...m };
          if (next[p.id] > 1) next[p.id] -= 1; else delete next[p.id];
          return next;
        });
        if ((qty[p.id] ?? 0) <= 1) setFolders((fs) => fs.map((f) => ({ ...f, items: f.items.filter((i) => i !== p.id) })));
      })}
      onFolder={(f) => run(async () => {
        const add = !f.items.includes(p.id);
        await toggleFolder(f.id, p.id, add);
        setFolders((fs) => fs.map((x) => (x.id === f.id ? { ...x, items: add ? [...x.items, p.id] : x.items.filter((i) => i !== p.id) } : x)));
      })}
      onColor={(c) => run(async () => {
        await setColor(p.id, c);
        setColors((m) => ({ ...m, [p.id]: c === "Auto" ? products.find((x) => x.id === p.id)?.color ?? "Review" : c }));
      })}
    />
  );

  return (
    <>
      <div className="bar" style={{ position: "relative" }}>
        <input type="search" placeholder="Search supplies" aria-label="Search supplies" value={q}
          onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} style={{ flex: 1, minWidth: 160 }} />
        <button aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
          Filters{kinds.length + shades.length ? ` (${kinds.length + shades.length})` : ""}
        </button>
        <label style={{ display: "flex", alignItems: "center", gap: 6 }}>Sort
          <select value={sort} onChange={(e) => setSort(e.target.value)}>{sorts.map((s) => <option key={s}>{s}</option>)}</select>
        </label>
      </div>
      {showFilters && (
        <div className="panel cards3">
          <fieldset><legend>Categories</legend>
            {categories.map((c) => <label key={c}><input type="checkbox" checked={kinds.includes(c)} onChange={() => toggle(kinds, setKinds, c)} />{c}</label>)}
          </fieldset>
          <fieldset><legend>Colors (inks, paper, envelopes)</legend>
            {palette.map((c) => <label key={c}><input type="checkbox" checked={shades.includes(c)} onChange={() => toggle(shades, setShades, c)} />{c}</label>)}
          </fieldset>
          <div><button onClick={() => { setKinds([]); setShades([]); setChoice(""); setQ(""); setSort("Newest"); }}>Clear filters</button></div>
        </div>
      )}
      {error && <p className="error" role="alert">{error} <button className="link" onClick={() => setError("")}>Dismiss</button></p>}

      {!filtering && (
        <>
          <h2>{lib ? "Favorites" : "New arrivals"}</h2>
          {featured.length ? <div className="grid">{featured.map(card)}</div>
            : <p className="muted">{lib ? "Choose “+ Favorites” on a supply to pin it here." : "No products yet."}</p>}
        </>
      )}

      <p className="muted">{lib ? "Filter by category or folder." : "Select a company to browse its products."}</p>
      <div className="tiles">
        {tiles.map((t) => (
          <button key={t} className={`tile${choice === t ? " active" : ""}`}
            onClick={() => { setChoice(choice === t ? "" : t); setKinds([]); setLimit(PAGE); }}>{t}</button>
        ))}
      </div>

      <h2>{choice || "All"} <span className="muted" style={{ fontSize: 16 }}>({shown.length})</span></h2>
      {shown.length ? <div className="grid">{shown.slice(0, limit).map(card)}</div>
        : <p>No matching supplies. {lib && <a href="/catalog">Browse the Catalog</a>}</p>}
      {shown.length > limit && <button onClick={() => setLimit(limit + PAGE)}>Show more</button>}
    </>
  );
}

function Supply({ p, lib, quantity, folders, onAdd, onRemove, onFolder, onColor }: {
  p: Product; lib: boolean; quantity: number; folders: Folder[];
  onAdd: (n: number) => Promise<void>; onRemove: () => Promise<void>;
  onFolder: (f: Folder) => Promise<void>; onColor: (c: string) => Promise<void>;
}) {
  const [amount, setAmount] = useState(1);
  const [pending, start] = useTransition();
  return (
    <article className={!lib && quantity ? "owned" : undefined}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img loading="lazy" src={p.image} alt={p.name} referrerPolicy="no-referrer" />
      <b>{p.name}</b>
      <small>{p.brand} · {p.category}</small>
      <span className="stock" aria-live="polite">{quantity ? `✓ In Library · ${quantity}` : ""}</span>
      {p.color && (
        <label style={{ fontSize: 14 }}>Color
          <select value={p.color} disabled={pending} onChange={(e) => start(() => onColor(e.target.value))}>
            <option value="Auto">Auto (reset)</option>
            {palette.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
      )}
      <div className="actions">
        {lib ? (
          <>
            {folders.map((f) => (
              <button key={f.id} disabled={pending} onClick={() => start(() => onFolder(f))}>
                {f.items.includes(p.id) ? "✓" : "+"} {f.name}
              </button>
            ))}
            <button className="danger" disabled={pending} onClick={() => start(onRemove)}>Remove one</button>
          </>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); start(async () => { await onAdd(amount); setAmount(1); }); }}>
            <input type="number" className="qty" min={1} max={999} required value={amount} aria-label="Quantity to add"
              onChange={(e) => setAmount(Math.max(1, Number(e.target.value) || 1))} />
            <button type="submit" className="primary" disabled={pending}>{quantity ? "Add more" : "Add to Library"}</button>
          </form>
        )}
      </div>
    </article>
  );
}
