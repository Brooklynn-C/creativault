import catalogData from "@/data/catalog.json";

export type Product = {
  id: string;
  brand: string;
  name: string;
  category: string;
  image: string;
  color?: string;
};

export const categories = ["Stamps", "Envelopes", "Inks", "Dies", "Paper", "Other"];
export const palette = [
  "Red", "Pink", "Orange", "Yellow", "Green", "Teal", "Blue", "Purple",
  "Brown", "Cream", "Gray", "White", "Black", "Multicolor", "Review",
];

/** Products from Gina K Designs and Concord & 9th, newest first. */
export const catalog = catalogData as Product[];
export const productsById = new Map(catalog.map((p) => [p.id, p]));
export const brands = [...new Set(catalog.map((p) => p.brand))].sort();

export function withColors(products: Product[], overrides: Record<string, string>) {
  return products.map((p) => (p.color && overrides[p.id] ? { ...p, color: overrides[p.id] } : p));
}
