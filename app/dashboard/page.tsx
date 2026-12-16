import Link from "next/link";
import { requireUser } from "@/lib/supabase/server";
import type { CalEvent, Person, Project } from "@/lib/data";
import { addDays, holidays, prettyDate, todayISO } from "@/lib/dates";

export default async function Dashboard() {
  const { supabase, user } = await requireUser();
  const today = todayISO();
  const soon = addDays(today, 45);
  const [lib, projects, events, people] = await Promise.all([
    supabase.from("library_items").select("quantity"),
    supabase.from("projects").select("*").order("day", { ascending: true, nullsFirst: false }),
    supabase.from("events").select("*").gte("day", today).order("day").limit(8),
    supabase.from("people").select("*"),
  ]);
  const all = (projects.data ?? []) as Project[];
  const upcoming = all.filter((p) => p.status !== "Finished").slice(0, 6);
  const finished = all.filter((p) => p.status === "Finished").sort((a, b) => (b.day ?? "").localeCompare(a.day ?? "")).slice(0, 4);
  const supplies = (lib.data ?? []).reduce((n, r) => n + r.quantity, 0);
  const year = Number(today.slice(0, 4));
  const birthdays = ((people.data ?? []) as Person[])
    .filter((p) => p.birthday)
    .map((p) => {
      let day = `${year}-${p.birthday}`;
      if (day < today) day = `${year + 1}-${p.birthday}`;
      return { name: p.name, day };
    })
    .filter((b) => b.day <= soon)
    .sort((a, b) => a.day.localeCompare(b.day));
  const nextHolidays = [...holidays(year), ...holidays(year + 1)].filter((h) => h.day >= today && h.day <= soon);

  return (
    <>
      <h1>Welcome back</h1>
      <p className="muted">Signed in as {user.email}</p>
      <div className="stats">
        <div className="stat"><b>{supplies}</b>supplies in your library</div>
        <div className="stat"><b>{all.filter((p) => p.status === "Upcoming").length}</b>upcoming projects</div>
        <div className="stat"><b>{all.filter((p) => p.status === "In progress").length}</b>in progress</div>
        <div className="stat"><b>{all.filter((p) => p.status === "Finished").length}</b>finished cards</div>
      </div>
      <div className="cards3">
        <section className="panel">
          <h2 style={{ marginTop: 0 }}>Up next</h2>
          {upcoming.length ? upcoming.map((p) => (
            <p key={p.id}><Link href={`/projects#p${p.id}`}>{p.title}</Link> <span className={`status ${p.status}`}>{p.status}</span>
              {p.day && <><br /><span className={p.day < today ? "late" : "muted"}>Due {prettyDate(p.day)}</span></>}</p>
          )) : <p className="muted">No upcoming projects. <Link href="/projects">Start one</Link>.</p>}
        </section>
        <section className="panel">
          <h2 style={{ marginTop: 0 }}>Coming up</h2>
          {((events.data ?? []) as CalEvent[]).map((e) => (
            <p key={e.id}><Link href={`/calendar?month=${e.day.slice(0, 7)}#e${e.id}`}>{e.person ? `${e.person} · ` : ""}{e.occasion}</Link><br />
              <span className="muted">{prettyDate(e.day)}{e.due && e.status === "Planned" ? ` · finish by ${prettyDate(e.due)}` : ""}</span></p>
          ))}
          {birthdays.map((b) => <p key={b.name + b.day}>🎂 {b.name}<br /><span className="muted">{prettyDate(b.day)}</span></p>)}
          {nextHolidays.map((h) => <p key={h.day}>{h.name}<br /><span className="muted">{prettyDate(h.day)}</span></p>)}
          {!events.data?.length && !birthdays.length && !nextHolidays.length && <p className="muted">Nothing in the next few weeks.</p>}
        </section>
        <section className="panel">
          <h2 style={{ marginTop: 0 }}>Recently finished</h2>
          {finished.length ? finished.map((p) => (
            <p key={p.id}><Link href={`/projects#p${p.id}`}>{p.title}</Link>{p.day && <><br /><span className="muted">{prettyDate(p.day)}</span></>}</p>
          )) : <p className="muted">Mark a project Finished to see it here.</p>}
        </section>
      </div>
    </>
  );
}
