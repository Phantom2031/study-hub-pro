import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Save, FileDown, PlayCircle, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/learn/$slug")({
  component: LearnPage,
});

type Course = {
  id: string;
  title: string;
  description: string | null;
  thumbnail_url: string | null;
};

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  video_url: string;
  duration: string | null;
  position: number;
};

type Material = {
  id: string;
  title: string;
  file_path: string;
  file_size: number | null;
};

function LearnPage() {
  const { slug } = Route.useParams();
  const { user, loading: authLoading } = useAuth();
  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [accessOk, setAccessOk] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading || !user) return;
    async function load() {
      const { data: c } = await supabase
        .from("courses")
        .select("id,title,description,thumbnail_url")
        .eq("slug", slug)
        .maybeSingle();
      if (!c) { setLoading(false); return; }
      setCourse(c as Course);

      const { data: p } = await supabase
        .from("purchases")
        .select("status")
        .eq("course_id", c.id)
        .eq("user_id", user!.id)
        .eq("status", "approved")
        .maybeSingle();

      if (!p) { setAccessOk(false); setLoading(false); return; }
      setAccessOk(true);

      const { data: l } = await supabase
        .from("lessons")
        .select("id,title,description,video_url,duration,position")
        .eq("course_id", c.id)
        .order("position");
      const lessonList = (l ?? []) as Lesson[];
      setLessons(lessonList);
      if (lessonList.length > 0) setActiveLesson(lessonList[0]);

      const { data: m } = await supabase
        .from("materials")
        .select("id,title,file_path,file_size")
        .eq("course_id", c.id);
      setMaterials((m ?? []) as Material[]);

      setLoading(false);
    }
    load();
  }, [slug, user, authLoading]);

  async function downloadMaterial(mat: Material) {
    const { data, error } = await supabase.storage
      .from("course-materials")
      .createSignedUrl(mat.file_path, 60);
    if (error || !data) {
      toast.error("Could not generate download link");
      return;
    }
    window.open(data.signedUrl, "_blank");
  }

  if (authLoading || loading) {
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
        <div className="flex-1 flex items-center justify-center"><Button asChild variant="hero"><Link to="/login">Log in to continue</Link></Button></div>
        <Footer />
      </div>
    );
  }

  if (!accessOk || !course) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex-1 flex flex-col items-center justify-center gap-4 px-4 text-center">
          <h2 className="text-2xl font-bold">No access to this course</h2>
          <p className="text-muted-foreground">Purchase the course or wait for payment approval.</p>
          <Button asChild variant="hero"><Link to="/courses">Browse courses</Link></Button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <section className="container mx-auto px-4 py-8 flex-1">
        <Link to="/dashboard" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to dashboard
        </Link>
        <h1 className="text-2xl md:text-3xl font-bold tracking-tight mb-6">{course.title}</h1>

        <div className="grid lg:grid-cols-[1fr_320px] gap-6">
          <div>
            {activeLesson ? (
              <div className="rounded-2xl overflow-hidden border border-border/60 bg-card">
                <div className="aspect-video bg-black">
                  <iframe
                    src={activeLesson.video_url}
                    title={activeLesson.title}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                <div className="p-6">
                  <h2 className="text-xl font-bold">{activeLesson.title}</h2>
                  {activeLesson.description && <p className="mt-2 text-sm text-muted-foreground">{activeLesson.description}</p>}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-border/60 bg-card p-12 text-center text-muted-foreground">
                No lessons yet — check back soon!
              </div>
            )}

            {materials.length > 0 && (
              <div className="mt-6 rounded-2xl border border-border/60 bg-card p-6">
                <h3 className="font-bold mb-4 flex items-center gap-2"><FileDown className="h-5 w-5 text-primary" /> Course materials</h3>
                <div className="space-y-2">
                  {materials.map((mat) => (
                    <button
                      key={mat.id}
                      onClick={() => downloadMaterial(mat)}
                      className="flex items-center justify-between w-full text-left p-3 rounded-lg border border-border/40 hover:border-primary/40 hover:bg-surface/50 transition-colors"
                    >
                      <span className="font-medium text-sm">{mat.title}</span>
                      <FileDown className="h-4 w-4 text-primary" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <aside className="rounded-2xl border border-border/60 bg-card overflow-hidden h-fit lg:sticky lg:top-24">
            <div className="p-4 border-b border-border/50 font-semibold text-sm">Lessons ({lessons.length})</div>
            <div className="max-h-[600px] overflow-y-auto divide-y divide-border/50">
              {lessons.map((lesson, i) => (
                <button
                  key={lesson.id}
                  onClick={() => setActiveLesson(lesson)}
                  className={`flex items-start gap-3 w-full text-left p-4 hover:bg-surface/50 transition-colors ${
                    activeLesson?.id === lesson.id ? "bg-primary/10 border-l-2 border-l-primary" : ""
                  }`}
                >
                  <span className="text-xs font-mono text-muted-foreground mt-0.5">{String(i + 1).padStart(2, "0")}</span>
                  <PlayCircle className={`h-4 w-4 mt-0.5 flex-shrink-0 ${activeLesson?.id === lesson.id ? "text-primary" : "text-muted-foreground"}`} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{lesson.title}</div>
                    {lesson.duration && <div className="text-xs text-muted-foreground">{lesson.duration}</div>}
                  </div>
                </button>
              ))}
            </div>
          </aside>
        </div>
      </section>
      <Footer />
    </div>
  );
}
