import type { SupabaseClient } from "@supabase/supabase-js";

export type Folder = { id: string; name: string; items: string[] };
export type Project = {
  id: string; title: string; card_type: string; status: string; day: string | null;
  tags: string; notes: string; supplies: string[]; photos: string[]; created_at: string;
};
export type Person = { id: string; name: string; birthday: string; colors: string; project_ids: string[] };
export type CalEvent = {
  id: string; person: string; occasion: string; day: string; due: string | null;
  project_id: string | null; removed_title: string; status: string;
};

export async function loadLibrary(supabase: SupabaseClient) {
  const [items, folders, folderItems, overrides] = await Promise.all([
    supabase.from("library_items").select("product_id, quantity, added_at").order("added_at", { ascending: false }),
    supabase.from("folders").select("id, name, created_at").order("created_at"),
    supabase.from("folder_items").select("folder_id, product_id"),
    supabase.from("color_overrides").select("product_id, color"),
  ]);
  const quantities: Record<string, number> = {};
  for (const r of items.data ?? []) quantities[r.product_id] = r.quantity;
  const list: Folder[] = (folders.data ?? []).map((f) => ({
    id: f.id, name: f.name,
    items: (folderItems.data ?? []).filter((i) => i.folder_id === f.id).map((i) => i.product_id),
  }));
  list.sort((a, b) => (a.name === "Favorites" ? -1 : b.name === "Favorites" ? 1 : 0));
  const colors: Record<string, string> = {};
  for (const r of overrides.data ?? []) colors[r.product_id] = r.color;
  return { quantities, order: (items.data ?? []).map((r) => r.product_id), folders: list, colors };
}

/** Adds a short-lived viewing link for each stored photo path. */
export async function signPhotos(supabase: SupabaseClient, projects: Project[]) {
  const paths = projects.flatMap((p) => p.photos);
  const urls: Record<string, string> = {};
  if (paths.length) {
    const { data } = await supabase.storage.from("project-photos").createSignedUrls(paths, 3600);
    for (const s of data ?? []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
  }
  return urls;
}
