"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient, requireUser } from "@/lib/supabase/server";
import { palette, productsById } from "@/lib/catalog";
import { addDays } from "@/lib/dates";

export type FormState = { error?: string; message?: string };

const text = (f: FormData, key: string) => String(f.get(key) ?? "").trim();
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const refresh = () => revalidatePath("/", "layout");

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

// ---------- Accounts ----------

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email");
  const password = String(form.get("password") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "Check your email and password and try again." };
  redirect("/dashboard");
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const email = text(form, "email");
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: "Choose a password with at least 8 characters." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) return { error: error.message };
  if (!data.session) {
    return { error: "Account created, but Supabase is still asking for email confirmation. Turn off “Confirm email” in Supabase (Authentication > Sign In / Providers > Email), then sign in." };
  }
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// ---------- Library ----------

export async function addToLibrary(productId: string, amount: number) {
  if (!productsById.has(productId) || !Number.isInteger(amount) || amount < 1 || amount > 999) throw new Error("Enter a positive whole number.");
  const { supabase } = await requireUser();
  const { data: row } = await supabase.from("library_items").select("quantity").eq("product_id", productId).maybeSingle();
  const quantity = (row?.quantity ?? 0) + amount;
  fail((await supabase.from("library_items").upsert({ product_id: productId, quantity })).error);
  return quantity;
}

export async function removeOne(productId: string) {
  const { supabase } = await requireUser();
  const { data: row } = await supabase.from("library_items").select("quantity").eq("product_id", productId).maybeSingle();
  if (!row) return;
  if (row.quantity > 1) {
    fail((await supabase.from("library_items").update({ quantity: row.quantity - 1 }).eq("product_id", productId)).error);
  } else {
    fail((await supabase.from("library_items").delete().eq("product_id", productId)).error);
    fail((await supabase.from("folder_items").delete().eq("product_id", productId)).error);
  }
  refresh();
}

export async function toggleFolder(folderId: string, productId: string, add: boolean) {
  const { supabase } = await requireUser();
  if (add) {
    fail((await supabase.from("folder_items").upsert({ folder_id: folderId, product_id: productId })).error);
  } else {
    fail((await supabase.from("folder_items").delete().eq("folder_id", folderId).eq("product_id", productId)).error);
  }
  refresh();
}

export async function createFolder(_: FormState, form: FormData): Promise<FormState> {
  const name = text(form, "name");
  if (!name || ["All", "Favorites"].includes(name)) return { error: "Choose a different folder name." };
  const { supabase } = await requireUser();
  const { error } = await supabase.from("folders").insert({ name });
  if (error) return { error: error.code === "23505" ? "You already have a folder with that name." : error.message };
  refresh();
  return { message: `Folder “${name}” created.` };
}

export async function deleteFolder(folderId: string) {
  const { supabase } = await requireUser();
  fail((await supabase.from("folders").delete().eq("id", folderId).neq("name", "Favorites")).error);
  refresh();
}

export async function ensureFavorites() {
  const { supabase } = await requireUser();
  await supabase.from("folders").upsert({ name: "Favorites" }, { onConflict: "user_id,name", ignoreDuplicates: true });
}

export async function setColor(productId: string, color: string) {
  const { supabase } = await requireUser();
  if (color === "Auto") {
    fail((await supabase.from("color_overrides").delete().eq("product_id", productId)).error);
  } else if (palette.includes(color) && productsById.get(productId)?.color) {
    fail((await supabase.from("color_overrides").upsert({ product_id: productId, color })).error);
  } else throw new Error("Choose a color from the list.");
  refresh();
}

// ---------- Projects ----------

export type ProjectInput = {
  id?: string;
  title: string;
  card_type: string;
  status: string;
  day: string;
  tags: string;
  notes: string;
  supplies: string[];
  photos: string[];
};

export async function saveProject(input: ProjectInput): Promise<FormState> {
  const { supabase, user } = await requireUser();
  const title = input.title.trim();
  if (!title) return { error: "Enter a project title." };
  if (!["Upcoming", "In progress", "Finished"].includes(input.status)) return { error: "Choose a status." };
  if (input.day && !isDate(input.day)) return { error: "Check the date." };
  if (input.photos.some((p) => !p.startsWith(`${user.id}/`))) return { error: "Photo upload failed. Try again." };
  const tags = [...new Set(input.tags.split(",").map((t) => t.trim()).filter(Boolean))].join(", ");
  const row = {
    title,
    card_type: input.card_type.trim(),
    status: input.status,
    day: input.day || null,
    tags,
    notes: input.notes.trim(),
    supplies: input.supplies.filter((s) => productsById.has(s)),
    photos: input.photos,
  };
  if (input.id) {
    const { data: old } = await supabase.from("projects").select("photos").eq("id", input.id).maybeSingle();
    if (!old) return { error: "This project was deleted. Refresh the page." };
    const { error } = await supabase.from("projects").update(row).eq("id", input.id);
    if (error) return { error: error.message };
    const dropped = (old.photos as string[]).filter((p) => !input.photos.includes(p));
    if (dropped.length) await supabase.storage.from("project-photos").remove(dropped);
  } else {
    const { error } = await supabase.from("projects").insert(row);
    if (error) return { error: error.message };
  }
  refresh();
  return { message: "Project saved." };
}

export async function deleteProject(id: string) {
  const { supabase } = await requireUser();
  const { data: project } = await supabase.from("projects").select("title, photos").eq("id", id).maybeSingle();
  if (!project) return;
  await supabase.from("events").update({ removed_title: project.title }).eq("project_id", id);
  const { data: linked } = await supabase.from("people").select("id, project_ids").contains("project_ids", [id]);
  for (const person of linked ?? []) {
    await supabase.from("people").update({ project_ids: (person.project_ids as string[]).filter((p) => p !== id) }).eq("id", person.id);
  }
  fail((await supabase.from("projects").delete().eq("id", id)).error);
  if (project.photos.length) await supabase.storage.from("project-photos").remove(project.photos);
  refresh();
}

// ---------- People ----------

export async function savePerson(_: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const id = text(form, "id");
  const name = text(form, "name");
  if (!name) return { error: "Enter a name." };
  const m = text(form, "month"), d = text(form, "dayOfMonth");
  let birthday = "";
  if (m || d) {
    const date = new Date(2000, Number(m) - 1, Number(d));
    if (!m || !d || date.getMonth() !== Number(m) - 1) return { error: "Choose a valid birthday month and day." };
    birthday = `${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  const row = { name, birthday, colors: text(form, "colors"), project_ids: form.getAll("projects").map(String) };
  const { error } = id ? await supabase.from("people").update(row).eq("id", id) : await supabase.from("people").insert(row);
  if (error) return { error: error.message };
  refresh();
  return { message: "Person saved." };
}

export async function deletePerson(id: string) {
  const { supabase } = await requireUser();
  fail((await supabase.from("people").delete().eq("id", id)).error);
  refresh();
}

// ---------- Calendar events ----------

export async function saveEvent(_: FormState, form: FormData): Promise<FormState> {
  const { supabase } = await requireUser();
  const id = text(form, "id");
  const occasion = text(form, "occasion");
  const day = text(form, "day");
  let due = text(form, "due");
  if (!occasion || !isDate(day)) return { error: "Enter an occasion and date." };
  if (due && !isDate(due)) return { error: "Check the finish-by date." };
  if (!due && !id) due = addDays(day, -7);
  if (due && due > day) return { error: "Choose a finish-by date on or before the occasion." };
  const row: Record<string, unknown> = { person: text(form, "person"), occasion, day, due: due || null };
  if (form.has("status")) {
    const status = text(form, "status");
    const projectId = text(form, "project");
    if (!["Planned", "Finished", "Given"].includes(status)) return { error: "Choose a status." };
    row.status = status;
    row.project_id = projectId || null;
    if (projectId) row.removed_title = "";
  }
  const { error } = id ? await supabase.from("events").update(row).eq("id", id) : await supabase.from("events").insert(row);
  if (error) return { error: error.message };
  refresh();
  return { message: "Occasion saved." };
}

export async function deleteEvent(id: string) {
  const { supabase } = await requireUser();
  fail((await supabase.from("events").delete().eq("id", id)).error);
  refresh();
}
