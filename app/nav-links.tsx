"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  ["/dashboard", "Home"],
  ["/catalog", "Catalog"],
  ["/library", "Library"],
  ["/projects", "Projects"],
  ["/calendar", "Calendar"],
];

export default function NavLinks() {
  const path = usePathname();
  return (
    <>
      {links.map(([href, label]) => (
        <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{label}</Link>
      ))}
    </>
  );
}
