"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/header";
import { getSupabase } from "@/lib/supabase";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let revision = 0;
    const db = getSupabase();
    async function verify() {
      const current = ++revision;
      try {
        const { data, error } = await db.auth.getUser();
        if (!active || current !== revision) return;
        if (error || !data.user) {
          setAllowed(false);
          router.replace("/login");
          return;
        }
        setAllowed(true);
      } catch {
        if (active && current === revision) { setAllowed(false); setFailed(true); }
      }
    }
    const { data: { subscription } } = db.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (!session) {
        ++revision;
        setAllowed(false);
        router.replace("/login");
      } else if (event === "SIGNED_IN" || event === "INITIAL_SESSION") {
        // Avoid calling Supabase auth methods inside its auth callback.
        setTimeout(() => { if (active) void verify(); }, 0);
      }
    });
    void verify();
    return () => { active = false; subscription.unsubscribe(); };
  }, [router]);

  if (!allowed) return <main aria-live="polite" style={{minHeight:"100vh",display:"grid",placeItems:"center"}}>{failed ? <a href="/login">Unable to verify session. Return to sign in.</a> : "Checking your session…"}</main>;
  return <><Header/><div className="site-frame">{children}</div></>;
}
