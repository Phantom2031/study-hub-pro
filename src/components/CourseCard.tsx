import { Link } from "@tanstack/react-router";
import { Clock, Star, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface CourseCardProps {
  course: {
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
}

export function CourseCard({ course }: CourseCardProps) {
  const discount = course.original_price
    ? Math.round(((course.original_price - course.price) / course.original_price) * 100)
    : 0;

  return (
    <Link
      to="/courses/$slug"
      params={{ slug: course.slug }}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-border/60 bg-card transition-all hover:border-primary/50 hover:shadow-glow hover:-translate-y-1"
    >
      <div className="relative aspect-video overflow-hidden bg-surface">
        {course.thumbnail_url ? (
          <img
            src={course.thumbnail_url}
            alt={course.title}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
            loading="lazy"
          />
        ) : (
          <div className="h-full w-full gradient-primary opacity-30" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-card via-card/30 to-transparent" />
        {discount > 0 && (
          <div className="absolute top-3 right-3 rounded-full bg-success/90 px-2.5 py-1 text-xs font-bold text-primary-foreground">
            {discount}% OFF
          </div>
        )}
        {course.category && (
          <Badge variant="secondary" className="absolute top-3 left-3 backdrop-blur bg-background/60">
            {course.category}
          </Badge>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-semibold text-lg leading-snug line-clamp-2 group-hover:text-primary transition-colors">
          {course.title}
        </h3>
        {course.description && (
          <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{course.description}</p>
        )}

        <div className="mt-4 flex items-center gap-4 text-xs text-muted-foreground">
          {course.instructor && (
            <span className="flex items-center gap-1">
              <Users className="h-3.5 w-3.5" /> {course.instructor}
            </span>
          )}
          {course.duration && (
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {course.duration}
            </span>
          )}
        </div>

        <div className="mt-5 flex items-end justify-between pt-4 border-t border-border/50">
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-gradient-primary">₹{course.price}</span>
            {course.original_price && course.original_price > course.price && (
              <span className="text-sm text-muted-foreground line-through">₹{course.original_price}</span>
            )}
          </div>
          <div className="flex items-center gap-1 text-xs text-warning">
            <Star className="h-3.5 w-3.5 fill-current" />
            <span className="font-semibold">4.8</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
