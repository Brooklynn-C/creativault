import { requireUser } from "@/lib/supabase/server";
import { productsById } from "@/lib/catalog";
import { loadLibrary, signPhotos, type Project } from "@/lib/data";
import ProjectsView from "@/components/projects-view";

export default async function ProjectsPage() {
  const { supabase, user } = await requireUser();
  const [{ data }, lib] = await Promise.all([
    supabase.from("projects").select("*").order("created_at", { ascending: false }),
    loadLibrary(supabase),
  ]);
  const projects = (data ?? []) as Project[];
  const photoUrls = await signPhotos(supabase, projects);
  const needed = new Set([...lib.order, ...projects.flatMap((p) => p.supplies)]);
  const products = Object.fromEntries([...needed].map((id) => [id, productsById.get(id)]).filter(([, p]) => p));
  return (
    <>
      <h1>Projects</h1>
      <ProjectsView userId={user.id} projects={projects} photoUrls={photoUrls} owned={lib.order} products={products} />
    </>
  );
}
