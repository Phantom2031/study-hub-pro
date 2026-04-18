-- Fix search_path on trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- Note: public buckets (course-thumbnails, avatars) intentionally allow public SELECT
-- so images can be loaded via getPublicUrl. The "listing" warning is a false positive
-- for this use case (we never use list() on the client). We acknowledge it.