import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./actions";
import NavLinks from "./nav-links";

export const metadata: Metadata = {
  title: "CreatiVaulty",
  description: "Organize your card-making supplies and keep track of finished and upcoming projects.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  let email: string | undefined;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    email = data.user?.email;
  }
  return (
    <html lang="en">
      <body>
        <nav className="top">
          <Link href={email ? "/dashboard" : "/"} className="brand">CreatiVaulty</Link>
          {email && <NavLinks />}
          <div className="right">
            {email ? (
              <form action={signOut}>
                <span className="muted">{email}</span>
                <button>Sign out</button>
              </form>
            ) : (
              <Link href="/login">Sign in</Link>
            )}
          </div>
        </nav>
        <main>{children}</main>
        <footer>Made for MIS325</footer>
      </body>
    </html>
  );
}
