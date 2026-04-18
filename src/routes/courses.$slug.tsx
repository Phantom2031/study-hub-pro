import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Clock, Users, Award, PlayCircle, Lock, CheckCircle2, ArrowLeft, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BuyDialog } from "@/components/BuyDialog";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/courses/$slug")({
  component: CourseDetailPage,
});

type Course = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  long_description: string | null;
  price: number;
  original_price: number | null;
  thumbnail_url: string | null;
  instructor: string | null;
  duration: string | null;
  level: string | null;
  category: string | null;
};

type Lesson = {
  id: string;
  title: string;
  description: string | null;
  duration: string | null;
  position: number;
  is_preview: boolean;
};

function CourseDetailPage() {
  const { slug } = Route.useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [course, setCourse] = useState<Course | null>(null);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [purchaseStatus, setPurchaseStatus] = useState<"none" | "pending" | "approved" | "rejected">("none");
  const [loading, setLoading] = useState(true);
  const [buyOpen, setBuyOpen] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const { data: c } = await supabase
        .from("courses")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();

      if (!c) {
        setLoading(false);
        return;
      }
      setCourse(c as Course);

      const { data: l } = await supabase
        .from("lessons")
        .select("id,title,description,duration,position,is_preview")
        .eq("course_id", c.id)
        .order("position");
      setLessons((l ?? []) as Lesson[]);

      if (user) {
        const { data: p } = await supabase
          .from("purchases")
          .select("status")
          .eq("course_id", c.id)
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();
        if (p) setPurchaseStatus(p.status as typeof purchaseStatus);
      }
      setLoading(false);
    }
    load();
  }, [slug, user]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (!course) {
    return (
      <div className="min-h-screen flex flex-col">
        <Header />
        <div className="flex-1 flex items-center justify-center text-muted-foreground">Course not found.</div>
        <Footer />
      </div>
    );
  }

  function handleBuyClick() {
    if (!user) {
      toast.info("Please log in to purchase");
      navigate({ to: "/login" });
      return;
    }
    setBuyOpen(true);
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <section className="relative gradient-hero border-b border-border/50">
        <div className="absolute inset-0 grid-pattern opacity-30" />
        <div className="container mx-auto px-4 py-10 md:py-16 relative">
          <Link to="/courses" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-6">
            <ArrowLeft className="h-4 w-4" /> Back to courses
          </Link>
          <div className="grid lg:grid-cols-[1fr_400px] gap-10">
            <div>
              {course.category && <Badge variant="secondary">{course.category}</Badge>}
              <h1 className="mt-4 text-3xl md:text-5xl font-bold tracking-tight leading-tight">{course.title}</h1>
              {course.description && (
                <p className="mt-4 text-lg text-muted-foreground">{course.description}</p>
              )}
              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                {course.instructor && <span className="flex items-center gap-2"><Users className="h-4 w-4" /> {course.instructor}</span>}
                {course.duration && <span className="flex items-center gap-2"><Clock className="h-4 w-4" /> {course.duration}</span>}
                {course.level && <span className="flex items-center gap-2"><Award className="h-4 w-4" /> {course.level}</span>}
              </div>
            </div>

            {/* Sticky purchase card */}
            <div className="lg:sticky lg:top-24 lg:self-start">
              <div className="rounded-2xl border border-border/60 bg-card overflow-hidden shadow-elegant">
                {course.thumbnail_url && (
                  <div className="aspect-video overflow-hidden">
                    <img src={course.thumbnail_url} alt={course.title} className="h-full w-full object-cover" />
                  </div>
                )}
                <div className="p-6">
                  <div className="flex items-baseline gap-3">
                    <span className="text-4xl font-bold text-gradient-primary">₹{course.price}</span>
                    {course.original_price && course.original_price > course.price && (
                      <span className="text-lg text-muted-foreground line-through">₹{course.original_price}</span>
                    )}
                  </div>

                  {purchaseStatus === "approved" ? (
                    <Button asChild variant="hero" size="lg" className="w-full mt-5">
                      <Link to="/dashboard">
                        <CheckCircle2 className="mr-2 h-5 w-5" /> Go to course
                      </Link>
                    </Button>
                  ) : purchaseStatus === "pending" ? (
                    <Button disabled variant="glow" size="lg" className="w-full mt-5">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Payment under review
                    </Button>
                  ) : (
                    <Button onClick={handleBuyClick} variant="hero" size="lg" className="w-full mt-5">
                      Buy now
                    </Button>
                  )}

                  <div className="mt-5 space-y-2 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-success" /> Lifetime access</div>
                    <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-success" /> Downloadable materials</div>
                    <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-success" /> Pay via UPI</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 max-w-4xl">
        {course.long_description && (
          <>
            <h2 className="text-2xl font-bold mb-4">About this course</h2>
            <p className="text-muted-foreground leading-relaxed mb-12 whitespace-pre-line">{course.long_description}</p>
          </>
        )}

        <h2 className="text-2xl font-bold mb-4">Course content</h2>
        <div className="rounded-2xl border border-border/60 bg-card divide-y divide-border/50">
          {lessons.map((lesson, i) => (
            <div key={lesson.id} className="flex items-center gap-4 p-4">
              <div className="flex-shrink-0 w-8 text-sm font-mono text-muted-foreground">{String(i + 1).padStart(2, "0")}</div>
              <div className="flex-shrink-0">
                {lesson.is_preview || purchaseStatus === "approved" ? (
                  <PlayCircle className="h-5 w-5 text-primary" />
                ) : (
                  <Lock className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-medium truncate">{lesson.title}</div>
                {lesson.description && <div className="text-xs text-muted-foreground truncate">{lesson.description}</div>}
              </div>
              {lesson.is_preview && <Badge variant="outline" className="text-xs">Preview</Badge>}
              {lesson.duration && <span className="text-xs text-muted-foreground">{lesson.duration}</span>}
            </div>
          ))}
        </div>
      </section>

      {course && (
        <BuyDialog
          open={buyOpen}
          onOpenChange={setBuyOpen}
          courseId={course.id}
          courseTitle={course.title}
          amount={course.price}
          onSubmitted={() => setPurchaseStatus("pending")}
        />
      )}

      <Footer />
    </div>
  );
}
