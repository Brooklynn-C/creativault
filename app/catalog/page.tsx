import { requireUser } from "@/lib/supabase/server";
import { catalog, withColors } from "@/lib/catalog";
import { loadLibrary } from "@/lib/data";
import SupplyBrowser from "@/components/supply-browser";

export default async function CatalogPage() {
  const { supabase } = await requireUser();
  const lib = await loadLibrary(supabase);
  return (
    <>
      <h1>Catalog</h1>
      <SupplyBrowser mode="catalog" products={withColors(catalog, lib.colors)} quantities={lib.quantities} folders={lib.folders} />
    </>
  );
}
