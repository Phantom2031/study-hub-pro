import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BookOpen, Clock, Loader2, ShoppingBag } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/dashboard")({
  component: DashboardPage,
  head: () => ({ meta: [{ title: "Dashboard — Studently" }] }),
});

type PurchaseRow = {
  id: string;
  status: "pending" | "approved" | "rejected";
  amount: number;
  created_at: string;
  courses: {
    id: string;
    slug: string;
    title: string;
    thumbnail_url: string | null;
    instructor: string | null;
    duration: string | null;
  } | null;
};

function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [purchases, setPurchases] = useState<PurchaseRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("purchases")
      .select("id,status,amount,created_at,courses(id,slug,title,thumbnail_url,instructor,duration)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setPurchases((data ?? []) as PurchaseRow[]);
        setLoading(false);
      });
  }, [user]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center gap-4 px-4 text-center">
          <h2 className="text-2xl font-bold">Please log in to view your dashboard</h2>
          <Button asChild variant="hero"><Link to="/login">Log in</Link></Button>
        </div>
        <Footer />
      </div>
    );
  }

  const approved = purchases.filter((p) => p.status === "approved");
  const pending = purchases.filter((p) => p.status === "pending");

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <section className="border-b border-border/50 bg-surface/30">
        <div className="container mx-auto px-4 py-10">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight">Your dashboard</h1>
          <p className="mt-2 text-muted-foreground">{user.email}</p>
        </div>
      </section>

      <section className="container mx-auto px-4 py-10 flex-1">
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : (
          <div className="space-y-12">
            {pending.length > 0 && (
              <div>
                <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                  <Clock className="h-5 w-5 text-warning" /> Pending approval ({pending.length})
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {pending.map((p) => (
                    <div key={p.id} className="rounded-2xl border border-warning/30 bg-card p-5">
                      <Badge variant="outline" className="border-warning/50 text-warning">Awaiting review</Badge>
                      <h3 className="mt-3 font-semibold line-clamp-2">{p.courses?.title}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">Submitted ₹{p.amount} on {new Date(p.created_at).toLocaleDateString()}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-primary" /> My courses ({approved.length})
              </h2>
              {approved.length === 0 ? (
                <div className="rounded-2xl border border-border/60 bg-card p-12 text-center">
                  <ShoppingBag className="h-10 w-10 mx-auto text-muted-foreground" />
                  <p className="mt-4 text-muted-foreground">You haven't unlocked any courses yet.</p>
                  <Button asChild variant="hero" className="mt-6">
                    <Link to="/courses">Browse courses</Link>
                  </Button>
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {approved.map((p) => p.courses && (
                    <Link
                      key={p.id}
                      to="/learn/$slug"
                      params={{ slug: p.courses.slug }}
                      className="group rounded-2xl border border-border/60 bg-card overflow-hidden hover:border-primary/50 hover:shadow-glow transition-all"
                    >
                      <div className="aspect-video overflow-hidden bg-surface">
                        {p.courses.thumbnail_url && (
                          <img src={p.courses.thumbnail_url} alt={p.courses.title} className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-500" />
                        )}
                      </div>
                      <div className="p-5">
                        <Badge variant="outline" className="border-success/50 text-success">Unlocked</Badge>
                        <h3 className="mt-3 font-semibold line-clamp-2 group-hover:text-primary">{p.courses.title}</h3>
                        {p.courses.instructor && <p className="mt-1 text-xs text-muted-foreground">by {p.courses.instructor}</p>}
                        <Button variant="glow" size="sm" className="mt-4 w-full">Continue learning</Button>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
