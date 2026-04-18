import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CourseCard } from "@/components/CourseCard";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/courses/")({
  component: CoursesPage,
  head: () => ({
    meta: [
      { title: "All courses — Studently" },
      { name: "description", content: "Browse premium video courses across math, science, computer science, and more." },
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

function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from("courses")
      .select("id,slug,title,description,price,original_price,thumbnail_url,instructor,duration,level,category")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .then(({ data }) => setCourses(data ?? []));
  }, []);

  const categories = Array.from(new Set(courses.map((c) => c.category).filter(Boolean) as string[]));

  const filtered = courses.filter((c) => {
    const matchSearch = c.title.toLowerCase().includes(search.toLowerCase()) ||
      (c.description?.toLowerCase().includes(search.toLowerCase()) ?? false);
    const matchCat = !activeCategory || c.category === activeCategory;
    return matchSearch && matchCat;
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <section className="border-b border-border/50 bg-surface/30">
        <div className="container mx-auto px-4 py-12 md:py-16">
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">
            All <span className="text-gradient-primary">courses</span>
          </h1>
          <p className="mt-3 text-muted-foreground">Find the perfect course to level up your skills.</p>

          <div className="mt-8 max-w-xl relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search courses..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-10 h-11"
            />
          </div>

          {categories.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              <Badge
                variant={!activeCategory ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => setActiveCategory(null)}
              >
                All
              </Badge>
              {categories.map((cat) => (
                <Badge
                  key={cat}
                  variant={activeCategory === cat ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </Badge>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 flex-1">
        {filtered.length === 0 ? (
          <div className="text-center py-20 text-muted-foreground">No courses match your search.</div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((c) => <CourseCard key={c.id} course={c} />)}
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
