import { requireUser } from "@/lib/supabase/server";
import { signPhotos, type CalEvent, type Person, type Project } from "@/lib/data";
import { todayISO } from "@/lib/dates";
import CalendarView from "@/components/calendar-view";

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const { month } = await searchParams;
  const { supabase } = await requireUser();
  const [events, people, projects] = await Promise.all([
    supabase.from("events").select("*").order("day"),
    supabase.from("people").select("*").order("name"),
    supabase.from("projects").select("*").order("created_at", { ascending: false }),
  ]);
  const projectList = (projects.data ?? []) as Project[];
  const firstPhotos = projectList.map((p) => ({ ...p, photos: p.photos.slice(0, 1) }));
  const photoUrls = await signPhotos(supabase, firstPhotos);
  const shown = month && /^\d{4}-\d{2}$/.test(month) ? month : todayISO().slice(0, 7);
  return (
    <>
      <h1>Calendar</h1>
      <CalendarView month={shown} today={todayISO()} events={(events.data ?? []) as CalEvent[]}
        people={(people.data ?? []) as Person[]} projects={firstPhotos} photoUrls={photoUrls} />
    </>
  );
}
