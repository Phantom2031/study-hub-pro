-- ============ ENUMS ============
CREATE TYPE public.app_role AS ENUM ('admin', 'student');
CREATE TYPE public.purchase_status AS ENUM ('pending', 'approved', 'rejected');

-- ============ PROFILES ============
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  full_name TEXT,
  avatar_url TEXT,
  college TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- ============ USER ROLES ============
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Security definer function to check role (avoids RLS recursion)
CREATE OR REPLACE FUNCTION public.has_role(_user_id UUID, _role app_role)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- ============ PAYMENT SETTINGS ============
CREATE TABLE public.payment_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  upi_id TEXT NOT NULL DEFAULT 'yourname@upi',
  payee_name TEXT NOT NULL DEFAULT 'Course Platform',
  instructions TEXT DEFAULT 'Scan the QR code with any UPI app to pay. After payment, upload the screenshot below for verification.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
INSERT INTO public.payment_settings (upi_id, payee_name) VALUES ('yourname@upi', 'Course Platform');

-- ============ COURSES ============
CREATE TABLE public.courses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  long_description TEXT,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  original_price NUMERIC(10,2),
  thumbnail_url TEXT,
  instructor TEXT,
  duration TEXT,
  level TEXT,
  category TEXT,
  is_published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;

-- ============ LESSONS ============
CREATE TABLE public.lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  video_url TEXT NOT NULL,
  duration TEXT,
  position INT NOT NULL DEFAULT 0,
  is_preview BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;

-- ============ MATERIALS ============
CREATE TABLE public.materials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;

-- ============ PURCHASES ============
CREATE TABLE public.purchases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  course_id UUID NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  status purchase_status NOT NULL DEFAULT 'pending',
  screenshot_path TEXT,
  utr_reference TEXT,
  notes TEXT,
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_purchases_user ON public.purchases(user_id);
CREATE INDEX idx_purchases_status ON public.purchases(status);
ALTER TABLE public.purchases ENABLE ROW LEVEL SECURITY;

-- ============ HELPER FN: user owns approved purchase for course ============
CREATE OR REPLACE FUNCTION public.has_course_access(_user_id UUID, _course_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.purchases
    WHERE user_id = _user_id AND course_id = _course_id AND status = 'approved'
  )
$$;

-- ============ updated_at trigger ============
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_courses_updated BEFORE UPDATE ON public.courses
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_purchases_updated BEFORE UPDATE ON public.purchases
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_payment_settings_updated BEFORE UPDATE ON public.payment_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============ AUTO-CREATE PROFILE + ROLE ON SIGNUP ============
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  );

  IF NEW.email = 'neerajsangwan2007@gmai.com' THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin');
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student');
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============ RLS POLICIES ============

-- profiles
CREATE POLICY "Users can view own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Admins view all profiles" ON public.profiles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id);

-- user_roles
CREATE POLICY "Users view own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Admins view all roles" ON public.user_roles
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage roles" ON public.user_roles
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- payment_settings
CREATE POLICY "Anyone can view payment settings" ON public.payment_settings
  FOR SELECT USING (true);
CREATE POLICY "Admins manage payment settings" ON public.payment_settings
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- courses
CREATE POLICY "Anyone can view published courses" ON public.courses
  FOR SELECT USING (is_published = true OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage courses" ON public.courses
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- lessons (preview lessons visible to all; full list to owners + admins)
CREATE POLICY "Preview lessons visible to all" ON public.lessons
  FOR SELECT USING (is_preview = true);
CREATE POLICY "Owners view all lessons" ON public.lessons
  FOR SELECT TO authenticated USING (public.has_course_access(auth.uid(), course_id));
CREATE POLICY "Admins view all lessons" ON public.lessons
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage lessons" ON public.lessons
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- materials
CREATE POLICY "Owners view materials" ON public.materials
  FOR SELECT TO authenticated USING (public.has_course_access(auth.uid(), course_id));
CREATE POLICY "Admins view all materials" ON public.materials
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins manage materials" ON public.materials
  FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- purchases
CREATE POLICY "Users view own purchases" ON public.purchases
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users create own purchases" ON public.purchases
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'pending');
CREATE POLICY "Users update own pending purchases" ON public.purchases
  FOR UPDATE TO authenticated USING (auth.uid() = user_id AND status = 'pending');
CREATE POLICY "Admins view all purchases" ON public.purchases
  FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update purchases" ON public.purchases
  FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- ============ STORAGE BUCKETS ============
INSERT INTO storage.buckets (id, name, public) VALUES
  ('course-thumbnails', 'course-thumbnails', true),
  ('payment-screenshots', 'payment-screenshots', false),
  ('course-materials', 'course-materials', false),
  ('avatars', 'avatars', true);

-- Storage policies: course-thumbnails (public read, admin write)
CREATE POLICY "Public read thumbnails" ON storage.objects
  FOR SELECT USING (bucket_id = 'course-thumbnails');
CREATE POLICY "Admins write thumbnails" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'course-thumbnails' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update thumbnails" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'course-thumbnails' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete thumbnails" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'course-thumbnails' AND public.has_role(auth.uid(), 'admin'));

-- avatars (public read, owner write to own folder)
CREATE POLICY "Public read avatars" ON storage.objects
  FOR SELECT USING (bucket_id = 'avatars');
CREATE POLICY "Users upload own avatar" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users update own avatar" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'avatars' AND auth.uid()::text = (storage.foldername(name))[1]);

-- payment-screenshots (user uploads to own folder; user can read own; admins read all)
CREATE POLICY "Users upload own screenshot" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'payment-screenshots' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Users read own screenshot" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'payment-screenshots' AND auth.uid()::text = (storage.foldername(name))[1]);
CREATE POLICY "Admins read all screenshots" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'payment-screenshots' AND public.has_role(auth.uid(), 'admin'));

-- course-materials (admins write; owners of approved purchase read via signed URL through admin client; we'll gate at signed-url generation)
CREATE POLICY "Admins write materials" ON storage.objects
  FOR INSERT TO authenticated WITH CHECK (bucket_id = 'course-materials' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins read materials" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'course-materials' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins delete materials" ON storage.objects
  FOR DELETE TO authenticated USING (bucket_id = 'course-materials' AND public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admins update materials" ON storage.objects
  FOR UPDATE TO authenticated USING (bucket_id = 'course-materials' AND public.has_role(auth.uid(), 'admin'));

-- ============ SEED COURSES ============
INSERT INTO public.courses (title, slug, description, long_description, price, original_price, instructor, duration, level, category, thumbnail_url) VALUES
  ('Mastering Calculus for Engineers', 'mastering-calculus', 'From limits to multivariable — built for first-year engineering students.', 'A complete calculus course covering limits, derivatives, integrals, sequences, series, and multivariable calculus. Includes 60+ video lessons, weekly problem sets, and downloadable cheat sheets.', 499, 1499, 'Dr. Anaya Kapoor', '40 hours', 'Beginner', 'Mathematics', 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=1200&q=80'),
  ('Data Structures & Algorithms in Python', 'dsa-python', 'Crack coding interviews with battle-tested patterns and 200+ problems.', 'Learn arrays, linked lists, trees, graphs, dynamic programming, and more. Solve 200 problems with detailed explanations and visualizations.', 799, 1999, 'Rahul Verma', '55 hours', 'Intermediate', 'Computer Science', 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=1200&q=80'),
  ('Organic Chemistry Decoded', 'organic-chemistry', 'Reactions, mechanisms, and named reactions made intuitive.', 'Master organic chemistry through visual mechanisms, electron-pushing arrows, and 80+ practice problems. Perfect for NEET/JEE aspirants.', 599, 1799, 'Prof. Meera Iyer', '35 hours', 'Beginner', 'Chemistry', 'https://images.unsplash.com/photo-1532634922-8fe0b757fb13?w=1200&q=80'),
  ('Microeconomics Essentials', 'microeconomics', 'Supply, demand, market structures — explained with real cases.', 'Build a strong foundation in microeconomic theory with case studies from the Indian economy.', 399, 1199, 'Dr. Arjun Mehta', '25 hours', 'Beginner', 'Economics', 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1200&q=80'),
  ('Full-Stack Web Development Bootcamp', 'fullstack-bootcamp', 'React, Node, Postgres — ship 5 production projects.', 'Comprehensive bootcamp covering frontend (React + TypeScript), backend (Node + Express), databases (Postgres), auth, deployment, and CI/CD.', 1299, 3999, 'Ananya Sharma', '80 hours', 'Intermediate', 'Computer Science', 'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=1200&q=80'),
  ('Physics for JEE Advanced', 'physics-jee', 'Mechanics, EM, modern physics — concept-first approach.', 'Concept-driven preparation for JEE Advanced with 100+ solved problems and previous year analysis.', 899, 2499, 'Dr. Vikram Singh', '60 hours', 'Advanced', 'Physics', 'https://images.unsplash.com/photo-1635070041078-e363dbe005cb?w=1200&q=80');

-- Seed a few preview lessons per course
INSERT INTO public.lessons (course_id, title, description, video_url, duration, position, is_preview)
SELECT id, 'Introduction & Course Overview', 'What you will learn and how to get the most out of this course.', 'https://www.youtube.com/embed/dQw4w9WgXcQ', '8:32', 1, true FROM public.courses;
INSERT INTO public.lessons (course_id, title, description, video_url, duration, position, is_preview)
SELECT id, 'Module 1 — Foundations', 'Building the conceptual foundation.', 'https://www.youtube.com/embed/dQw4w9WgXcQ', '24:10', 2, false FROM public.courses;
INSERT INTO public.lessons (course_id, title, description, video_url, duration, position, is_preview)
SELECT id, 'Module 2 — Core Concepts', 'Deep dive into the core ideas.', 'https://www.youtube.com/embed/dQw4w9WgXcQ', '32:45', 3, false FROM public.courses;
INSERT INTO public.lessons (course_id, title, description, video_url, duration, position, is_preview)
SELECT id, 'Module 3 — Practice Problems', 'Apply what you have learned.', 'https://www.youtube.com/embed/dQw4w9WgXcQ', '28:20', 4, false FROM public.courses;