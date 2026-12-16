"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/lib/catalog";
import type { Project } from "@/lib/data";
import { prettyDate, todayISO } from "@/lib/dates";
import { deleteProject, saveProject } from "@/app/actions";
import { createClient } from "@/lib/supabase/client";

type Shared = { userId: string; photoUrls: Record<string, string>; owned: string[]; products: Record<string, Product> };
const statuses = ["Upcoming", "In progress", "Finished"];

export default function ProjectsView({ projects, ...shared }: Shared & { projects: Project[] }) {
  const [tab, setTab] = useState("All");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(projects.length === 0);
  const term = q.trim().toLowerCase();
  const shown = projects
    .filter((p) => tab === "All" || p.status === tab)
    .filter((p) => !term || `${p.title} ${p.tags} ${p.card_type}`.toLowerCase().includes(term))
    .sort((a, b) => {
      // Upcoming work: soonest date first. Finished work: most recent first.
      if (tab === "Finished") return (b.day ?? "").localeCompare(a.day ?? "");
      if (tab !== "All") return (a.day ?? "9999").localeCompare(b.day ?? "9999");
      return 0;
    });
  const count = (s: string) => projects.filter((p) => s === "All" || p.status === s).length;
  return (
    <>
      <details className="panel" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
        <summary>+ New project</summary>
        {open && <ProjectForm {...shared} onDone={() => setOpen(false)} />}
      </details>
      <div className="tabs">
        {["All", ...statuses].map((s) => (
          <button key={s} aria-pressed={tab === s} onClick={() => setTab(s)}>{s} ({count(s)})</button>
        ))}
        <input type="search" placeholder="Find by title, type or tag" aria-label="Find projects" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: 1, minWidth: 180 }} />
      </div>
      {shown.length === 0 && <p className="muted">No projects here yet.</p>}
      {shown.map((p) => <ProjectCard key={p.id} p={p} {...shared} />)}
    </>
  );
}

function ProjectCard({ p, ...shared }: Shared & { p: Project }) {
  const [editing, setEditing] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const late = p.status !== "Finished" && p.day && p.day < todayISO();
  return (
    <section className="panel" id={`p${p.id}`}>
      <h2 style={{ marginTop: 0 }}>{p.title} <span className={`status ${p.status}`}>{p.status}</span></h2>
      <p>
        {p.card_type}{p.card_type && p.day ? " · " : ""}
        {p.day && <span className={late ? "late" : undefined}>{p.status === "Finished" ? "Finished " : "Due "}{prettyDate(p.day)}{late ? " (past due)" : ""}</span>}
      </p>
      {p.tags && <p>{p.tags.split(",").map((t) => <span className="chip" key={t}>{t.trim()}</span>)}</p>}
      {p.notes && <p style={{ whiteSpace: "pre-wrap" }}>{p.notes}</p>}
      {p.photos.length > 0 && (
        // eslint-disable-next-line @next/next/no-img-element
        <div className="photos">{p.photos.map((ph, i) => shared.photoUrls[ph] && <img key={ph} src={shared.photoUrls[ph]} alt={`${p.title} photo ${i + 1}`} />)}</div>
      )}
      {p.supplies.length > 0 && (
        <>
          <h3>Supplies used</h3>
          <div className="grid">
            {p.supplies.map((id) => {
              const s = shared.products[id];
              return s ? (
                <article key={id}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img loading="lazy" src={s.image} alt={s.name} referrerPolicy="no-referrer" />
                  <b>{s.name}</b><small>{s.brand} · {s.category}</small>
                </article>
              ) : null;
            })}
          </div>
        </>
      )}
      <div className="bar">
        <button onClick={() => setEditing(!editing)}>{editing ? "Close editor" : "Edit project"}</button>
        <button className="danger" disabled={pending} onClick={() => {
          if (confirm("Delete this project and its photos? Supplies stay in your library.")) start(async () => { await deleteProject(p.id); router.refresh(); });
        }}>Delete project</button>
      </div>
      {editing && <ProjectForm {...shared} p={p} onDone={() => setEditing(false)} />}
    </section>
  );
}

function ProjectForm({ p, userId, photoUrls, owned, products, onDone }: Shared & { p?: Project; onDone: () => void }) {
  const [keep, setKeep] = useState<string[]>(p?.photos ?? []);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  const router = useRouter();
  const supplyIds = [...owned, ...(p?.supplies ?? []).filter((s) => !owned.includes(s))];

  async function submit(form: FormData) {
    setError("");
    const files = (form.getAll("photo") as File[]).filter((f) => f.size > 0);
    for (const f of files) {
      if (!["image/jpeg", "image/png"].includes(f.type) || f.size > 5 * 1024 * 1024) {
        setError("Choose JPG or PNG photos up to 5 MB each.");
        return;
      }
    }
    const supabase = createClient();
    const uploaded: string[] = [];
    for (const f of files) {
      const path = `${userId}/${crypto.randomUUID()}.${f.type === "image/png" ? "png" : "jpg"}`;
      const { error: upErr } = await supabase.storage.from("project-photos").upload(path, f, { contentType: f.type });
      if (upErr) { setError(`Photo upload failed: ${upErr.message}`); return; }
      uploaded.push(path);
    }
    const result = await saveProject({
      id: p?.id,
      title: String(form.get("title") ?? ""),
      card_type: String(form.get("card_type") ?? ""),
      status: String(form.get("status") ?? "Upcoming"),
      day: String(form.get("day") ?? ""),
      tags: String(form.get("tags") ?? ""),
      notes: String(form.get("notes") ?? ""),
      supplies: form.getAll("supply").map(String),
      photos: [...keep, ...uploaded],
    });
    if (result.error) {
      if (uploaded.length) await supabase.storage.from("project-photos").remove(uploaded);
      setError(result.error);
      return;
    }
    router.refresh();
    onDone();
  }

  return (
    <form className="stack" action={(f) => start(() => submit(f))}>
      <label>Project title<input name="title" defaultValue={p?.title} required /></label>
      <div className="cards3">
        <label>Card type<input name="card_type" defaultValue={p?.card_type} placeholder="Birthday, sympathy, thank you…" /></label>
        <label>Status<select name="status" defaultValue={p?.status ?? "Upcoming"}>{statuses.map((s) => <option key={s}>{s}</option>)}</select></label>
        <label>Due or finished date (optional)<input type="date" name="day" defaultValue={p?.day ?? ""} /></label>
      </div>
      <label>Tags, separated by commas<input name="tags" defaultValue={p?.tags} placeholder="floral, masculine" /></label>
      <label>Notes<textarea name="notes" defaultValue={p?.notes} placeholder="Ideas, techniques, who it's for…" /></label>
      <fieldset>
        <legend>Supplies used</legend>
        {supplyIds.length ? supplyIds.map((id) => (
          <label key={id}>
            <input type="checkbox" name="supply" value={id} defaultChecked={p?.supplies.includes(id)} />
            {products[id]?.name ?? id} {products[id] && <span className="muted">· {products[id].brand}</span>}
          </label>
        )) : "Add supplies from the Catalog to choose them here."}
      </fieldset>
      {keep.length > 0 && (
        <div className="photos">
          {keep.map((ph, i) => (
            <label key={ph}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {photoUrls[ph] && <img className="thumb" src={photoUrls[ph]} alt={`Photo ${i + 1}`} />}
              <button type="button" className="link" onClick={() => setKeep(keep.filter((k) => k !== ph))}>Remove photo</button>
            </label>
          ))}
        </div>
      )}
      <label>Add photos (JPG or PNG, up to 5 MB each)<input type="file" name="photo" multiple accept="image/jpeg,image/png" /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <div><button type="submit" className="primary" disabled={pending}>{pending ? "Saving…" : "Save project"}</button></div>
    </form>
  );
}
