import { requireUser } from "@/lib/supabase/server";
import { productsById, withColors, type Product } from "@/lib/catalog";
import { loadLibrary } from "@/lib/data";
import { ensureFavorites } from "../actions";
import SupplyBrowser from "@/components/supply-browser";
import FolderManager from "@/components/folder-manager";

export default async function LibraryPage() {
  const { supabase } = await requireUser();
  let lib = await loadLibrary(supabase);
  if (!lib.folders.some((f) => f.name === "Favorites")) {
    await ensureFavorites();
    lib = await loadLibrary(supabase);
  }
  const owned = lib.order.map((id) => productsById.get(id)).filter(Boolean) as Product[];
  return (
    <>
      <h1>Library</h1>
      <SupplyBrowser key={lib.folders.map((f) => f.id).join()} mode="library" products={withColors(owned, lib.colors)} quantities={lib.quantities} folders={lib.folders} />
      <FolderManager folders={lib.folders} />
    </>
  );
}
