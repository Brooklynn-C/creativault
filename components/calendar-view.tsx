"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { CalEvent, Person, Project } from "@/lib/data";
import { holidays, iso, monthNames, prettyDate } from "@/lib/dates";
import { deleteEvent, deletePerson, saveEvent, savePerson, type FormState } from "@/app/actions";

type Props = { month: string; today: string; events: CalEvent[]; people: Person[]; projects: Project[]; photoUrls: Record<string, string> };

export default function CalendarView({ month, today, events, people, projects, photoUrls }: Props) {
  const [y, m] = month.split("-").map(Number);
  const shift = (n: number) => iso(new Date(y, m - 1 + n, 1)).slice(0, 7);
  const first = new Date(y, m - 1, 1);
  const start = new Date(y, m - 1, 1 - first.getDay());
  const weeks: Date[][] = [];
  for (let w = 0; w < 6; w++) {
    const week = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + i));
    if (w > 3 && week[0].getMonth() !== m - 1) break;
    weeks.push(week);
  }
  const hols = holidays(y);
  const byId = Object.fromEntries(projects.map((p) => [p.id, p]));
  const [who, setWho] = useState("");

  return (
    <>
      <NewEvent people={people} />
      <div className="bar">
        <Link href={`/calendar?month=${shift(-1)}`}>← Previous</Link>
        <h2 style={{ margin: "8px 12px" }}>{monthNames[m - 1]} {y}</h2>
        <Link href={`/calendar?month=${shift(1)}`}>Next →</Link>
        <Link href="/calendar">Today</Link>
      </div>
      <table className="cal">
        <thead><tr>{["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => <th key={d}>{d}</th>)}</tr></thead>
        <tbody>
          {weeks.map((week, wi) => (
            <tr key={wi}>
              {week.map((d) => {
                const day = iso(d);
                if (d.getMonth() !== m - 1) return <td key={day} style={{ background: "transparent" }} />;
                return (
                  <td key={day} className={day === today ? "today" : undefined}>
                    <span className="d">{d.getDate()}</span>
                    {hols.filter((h) => h.day === day).map((h) => <span key={h.name} className="ev holiday">{h.name}</span>)}
                    {people.filter((p) => p.birthday && p.birthday === day.slice(5)).map((p) => <a key={p.id} className="ev" href={`#person${p.id}`}>🎂 {p.name}</a>)}
                    {events.filter((e) => e.due === day && e.status === "Planned").map((e) => <a key={"due" + e.id} className="ev late" href={`#e${e.id}`}>Due · {e.person || e.occasion}</a>)}
                    {events.filter((e) => e.day === day).map((e) => <a key={e.id} className="ev" href={`#e${e.id}`}>{e.person ? `${e.person} · ` : ""}{e.occasion}</a>)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <h2 id="people">People</h2>
      <div className="bar">
        <input type="search" placeholder="Search by name" aria-label="Search people" value={who} onChange={(e) => setWho(e.target.value)} />
      </div>
      <details className="panel"><summary>+ Add person</summary><PersonForm projects={projects} /></details>
      {people.filter((p) => p.name.toLowerCase().includes(who.trim().toLowerCase())).map((p) => (
        <PersonCard key={p.id} p={p} projects={projects} byId={byId} />
      ))}

      <h2>Occasions</h2>
      {events.length === 0 && <p className="muted">Add an occasion above to start planning cards.</p>}
      {events.map((e) => <EventCard key={e.id} e={e} today={today} projects={projects} byId={byId} photoUrls={photoUrls} />)}
    </>
  );
}

function Status({ state }: { state: FormState }) {
  return <>{state.error && <span className="error" role="alert">{state.error}</span>}{state.message && <span className="ok">{state.message}</span>}</>;
}

function NewEvent({ people }: { people: Person[] }) {
  const [state, action, pending] = useActionState(saveEvent, {} as FormState);
  return (
    <form className="panel" action={action}>
      <label>Recipient (optional)<input name="person" list="names" /></label>
      <datalist id="names">{people.map((p) => <option key={p.id} value={p.name} />)}</datalist>
      <label>Occasion<input name="occasion" defaultValue="Birthday" required /></label>
      <label>Event date<input type="date" name="day" required /></label>
      <label>Finish by (default 7 days early)<input type="date" name="due" /></label>
      <button className="primary" disabled={pending}>Add occasion</button>
      <Status state={state} />
    </form>
  );
}

function PersonForm({ p, projects }: { p?: Person; projects: Project[] }) {
  const [state, action, pending] = useActionState(savePerson, {} as FormState);
  const [bm, bd] = p?.birthday ? p.birthday.split("-").map(Number) : [0, 0];
  return (
    <form className="stack" action={action}>
      <input type="hidden" name="id" value={p?.id ?? ""} />
      <label>Name<input name="name" required defaultValue={p?.name} /></label>
      <div className="bar">
        <label>Birthday month<select name="month" defaultValue={bm || ""}><option value="">Month</option>{monthNames.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>
        <label>Birthday day<select name="dayOfMonth" defaultValue={bd || ""}><option value="">Day</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>
      </div>
      <label>Favorite colors<input name="colors" placeholder="Sage, lavender" defaultValue={p?.colors} /></label>
      <fieldset><legend>Cards made for them</legend>
        {projects.length ? projects.map((pr) => (
          <label key={pr.id}><input type="checkbox" name="projects" value={pr.id} defaultChecked={p?.project_ids.includes(pr.id)} />{pr.title} <span className="muted">{prettyDate(pr.day)}</span></label>
        )) : "Create a project to attach it here."}
      </fieldset>
      <div><button className="primary" disabled={pending}>Save person</button> <Status state={state} /></div>
    </form>
  );
}

function PersonCard({ p, projects, byId }: { p: Person; projects: Project[]; byId: Record<string, Project> }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  const [bm, bd] = p.birthday ? p.birthday.split("-").map(Number) : [0, 0];
  return (
    <section className="panel" id={`person${p.id}`}>
      <h3 style={{ marginTop: 0 }}>{p.name}</h3>
      <p>Birthday · {bm ? `${monthNames[bm - 1]} ${bd}` : "—"} &nbsp; Favorite colors · {p.colors || "—"}</p>
      <p>{p.project_ids.filter((id) => byId[id]).map((id) => <Link key={id} className="chip" href={`/projects#p${id}`}>{byId[id].title}</Link>)}</p>
      <details><summary>Edit person</summary><PersonForm p={p} projects={projects} /></details>
      <button className="danger" disabled={pending} style={{ marginTop: 8 }} onClick={() => {
        if (confirm(`Remove ${p.name}? Projects and saved occasions stay.`)) start(async () => { await deletePerson(p.id); router.refresh(); });
      }}>Remove person</button>
    </section>
  );
}

function EventCard({ e, today, projects, byId, photoUrls }: { e: CalEvent; today: string; projects: Project[]; byId: Record<string, Project>; photoUrls: Record<string, string> }) {
  const [state, action, pending] = useActionState(saveEvent, {} as FormState);
  const [deleting, start] = useTransition();
  const router = useRouter();
  const card = e.project_id ? byId[e.project_id] : undefined;
  const late = e.due && e.due < today && e.status === "Planned";
  return (
    <section className="panel" id={`e${e.id}`}>
      <h3 style={{ marginTop: 0 }}>{e.person ? `${e.person} · ` : ""}{e.occasion} · {prettyDate(e.day)} <span className={`status ${e.status}`}>{e.status}</span></h3>
      {e.due && <p className={late ? "late" : undefined}>Finish by {prettyDate(e.due)}{late ? " (past due)" : ""}</p>}
      {card ? (
        <Link href={`/projects#p${card.id}`}>
          {card.title}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {card.photos[0] && photoUrls[card.photos[0]] && <img className="thumb" style={{ display: "block" }} src={photoUrls[card.photos[0]]} alt={card.title} />}
        </Link>
      ) : e.removed_title ? <p className="muted">Removed project · {e.removed_title}</p> : null}
      <details><summary>Edit occasion</summary>
        <form action={action}>
          <input type="hidden" name="id" value={e.id} />
          <label>Occasion<input name="occasion" defaultValue={e.occasion} required /></label>
          <label>Recipient (optional)<input name="person" list="names" defaultValue={e.person} /></label>
          <label>Event date<input type="date" name="day" required defaultValue={e.day} /></label>
          <label>Finish by<input type="date" name="due" defaultValue={e.due ?? ""} /></label>
          <label>Card<select name="project" defaultValue={e.project_id ?? ""}><option value="">Choose project</option>{projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
          <label>Status<select name="status" defaultValue={e.status}>{["Planned", "Finished", "Given"].map((s) => <option key={s}>{s}</option>)}</select></label>
          <button className="primary" disabled={pending}>Save occasion</button>
          <Status state={state} />
        </form>
      </details>
      <button className="danger" disabled={deleting} style={{ marginTop: 8 }} onClick={() => {
        if (confirm("Delete this occasion? Linked projects and people stay saved.")) start(async () => { await deleteEvent(e.id); router.refresh(); });
      }}>Delete occasion</button>
    </section>
  );
}
