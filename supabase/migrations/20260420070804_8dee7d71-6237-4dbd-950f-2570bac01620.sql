-- Add featured flag to courses
ALTER TABLE public.courses ADD COLUMN IF NOT EXISTS is_featured boolean NOT NULL DEFAULT false;

-- Update handle_new_user trigger to grant admin to BOTH spellings (typo + correct)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, full_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1))
  );

  IF NEW.email IN ('neerajsangwan2007@gmai.com', 'neerajsangwan2007@gmail.com') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
    ON CONFLICT DO NOTHING;
  ELSE
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student')
    ON CONFLICT DO NOTHING;
  END IF;

  RETURN NEW;
END;
$function$;

-- Make sure the trigger exists on auth.users
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Backfill: if either admin email already signed up, ensure admin role exists
INSERT INTO public.user_roles (user_id, role)
SELECT u.id, 'admin'::app_role
FROM auth.users u
WHERE u.email IN ('neerajsangwan2007@gmai.com', 'neerajsangwan2007@gmail.com')
  AND NOT EXISTS (
    SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role = 'admin'
  );

-- Allow admins to delete purchases (for cleanup) - optional
CREATE POLICY "Admins delete purchases"
ON public.purchases FOR DELETE
TO authenticated
USING (public.has_role(auth.uid(), 'admin'));