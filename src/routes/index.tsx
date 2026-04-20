import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Sparkles, Trophy, Zap, CheckCircle2, Star } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CourseCard } from "@/components/CourseCard";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  component: HomePage,
  head: () => ({
    meta: [
      { title: "Studently — Premium courses for ambitious college students" },
      { name: "description", content: "Master engineering, science, and tech with curated video courses, downloadable materials, and expert instructors. Pay via UPI." },
    ],
  }),
});

type Course = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  price: number;
  original_price: number | null;
  thumbnail_url: string | null;
  instructor: string | null;
  duration: string | null;
  level: string | null;
  category: string | null;
};

function HomePage() {
  const [courses, setCourses] = useState<Course[]>([]);

  useEffect(() => {
    async function load() {
      const { data: featured } = await supabase
        .from("courses")
        .select("id,slug,title,description,price,original_price,thumbnail_url,instructor,duration,level,category")
        .eq("is_published", true)
        .eq("is_featured", true)
        .limit(6);
      if (featured && featured.length > 0) {
        setCourses(featured);
        return;
      }
      const { data } = await supabase
        .from("courses")
        .select("id,slug,title,description,price,original_price,thumbnail_url,instructor,duration,level,category")
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(6);
      setCourses(data ?? []);
    }
    load();
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden gradient-hero">
        <div className="absolute inset-0 grid-pattern opacity-40" />
        <div className="container mx-auto px-4 pt-20 pb-24 md:pt-32 md:pb-40 relative">
          <div className="max-w-3xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-medium text-primary backdrop-blur-sm mb-8">
              <Sparkles className="h-3.5 w-3.5" />
              Premium courses, designed for India's brightest
            </div>
            <h1 className="text-4xl md:text-6xl lg:text-7xl font-bold tracking-tight leading-[1.05]">
              Learn smarter.
              <br />
              <span className="text-gradient-primary">Ace every exam.</span>
            </h1>
            <p className="mt-6 text-lg md:text-xl text-muted-foreground max-w-2xl mx-auto">
              Premium video courses + downloadable materials from India's top educators.
              Built for college students who refuse to settle for average.
            </p>
            <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Button asChild variant="hero" size="xl">
                <Link to="/courses">
                  Browse courses <ArrowRight className="ml-1 h-5 w-5" />
                </Link>
              </Button>
              <Button asChild variant="glow" size="xl">
                <Link to="/signup">Create free account</Link>
              </Button>
            </div>
            <div className="mt-12 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" /> UPI payments
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" /> Lifetime access
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" /> Mobile-friendly
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats */}
      <section className="border-y border-border/50 bg-surface/30">
        <div className="container mx-auto px-4 py-12">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[
              { v: "12K+", l: "Active students" },
              { v: "60+", l: "Premium courses" },
              { v: "4.8★", l: "Average rating" },
              { v: "98%", l: "Completion rate" },
            ].map((s) => (
              <div key={s.l}>
                <div className="text-3xl md:text-4xl font-bold text-gradient-primary">{s.v}</div>
                <div className="mt-1 text-xs md:text-sm text-muted-foreground">{s.l}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container mx-auto px-4 py-20 md:py-28">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
            Built for <span className="text-gradient-primary">serious learners</span>
          </h2>
          <p className="mt-4 text-muted-foreground">
            Everything you need to master your subjects — and nothing you don't.
          </p>
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              icon: BookOpen,
              title: "Curated content",
              desc: "Every lesson reviewed by subject experts. No fluff, just signal.",
            },
            {
              icon: Zap,
              title: "Instant UPI payments",
              desc: "Pay with any UPI app. Access unlocks within minutes of approval.",
            },
            {
              icon: Trophy,
              title: "Top instructors",
              desc: "Learn from IIT alumni, top professors, and industry veterans.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="group relative rounded-2xl border border-border/60 bg-card p-8 hover:border-primary/40 hover:shadow-card transition-all"
            >
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl gradient-primary shadow-glow mb-5">
                <f.icon className="h-6 w-6 text-primary-foreground" />
              </div>
              <h3 className="text-xl font-semibold">{f.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Courses */}
      <section className="container mx-auto px-4 pb-20 md:pb-28">
        <div className="flex items-end justify-between mb-10">
          <div>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight">Featured courses</h2>
            <p className="mt-2 text-muted-foreground">Hand-picked bestsellers loved by students.</p>
          </div>
          <Button asChild variant="ghost" className="hidden sm:flex">
            <Link to="/courses">View all <ArrowRight className="ml-1 h-4 w-4" /></Link>
          </Button>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((c) => <CourseCard key={c.id} course={c} />)}
        </div>
      </section>

      {/* CTA */}
      <section className="container mx-auto px-4 pb-24">
        <div className="relative overflow-hidden rounded-3xl gradient-primary p-12 md:p-16 text-center shadow-glow">
          <div className="absolute inset-0 grid-pattern opacity-20" />
          <div className="relative">
            <Star className="h-10 w-10 mx-auto text-primary-foreground mb-4" />
            <h2 className="text-3xl md:text-5xl font-bold text-primary-foreground tracking-tight">
              Start learning today
            </h2>
            <p className="mt-4 text-primary-foreground/90 max-w-xl mx-auto">
              Join thousands of students who are crushing their goals with Studently.
            </p>
            <Button asChild size="xl" variant="secondary" className="mt-8">
              <Link to="/signup">Get started — it's free <ArrowRight className="ml-1 h-5 w-5" /></Link>
            </Button>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
