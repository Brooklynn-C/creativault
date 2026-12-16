import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getUser();
    if (data.user) redirect("/dashboard");
  }
  return (
    <div className="hero">
      <h1>Your card-making library, organized</h1>
      <p>Browse thousands of stamps, dies, inks and papers, track what you own, and plan every card from idea to finished.</p>
      <Link href="/login"><button className="primary">Get started</button></Link>
      <div className="cards3" style={{ marginTop: 40, textAlign: "left" }}>
        <div className="panel"><h3>Catalog &amp; Library</h3><p>Add supplies from Gina K Designs and Concord &amp; 9th, with quantities, folders and color filters.</p></div>
        <div className="panel"><h3>Projects</h3><p>Keep upcoming, in-progress and finished cards with photos, tags and the supplies you used.</p></div>
        <div className="panel"><h3>Calendar</h3><p>Remember birthdays and holidays, set finish-by dates, and link each card you give.</p></div>
      </div>
    </div>
  );
}
