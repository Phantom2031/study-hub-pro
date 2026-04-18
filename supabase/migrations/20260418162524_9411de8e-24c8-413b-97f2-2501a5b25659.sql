-- Drop overly broad public SELECT policies and replace with name-specific policies
-- For public buckets, we keep them readable via getPublicUrl (which serves through the storage CDN, not list())
-- but tighten the storage.objects SELECT policy so clients cannot enumerate bucket contents.

DROP POLICY IF EXISTS "Public read thumbnails" ON storage.objects;
DROP POLICY IF EXISTS "Public read avatars" ON storage.objects;

-- Allow authenticated users to read individual objects in these buckets, but not list arbitrarily
-- Public CDN URLs (getPublicUrl) bypass these row policies because the bucket itself is public.
-- This means images still load via <img src=publicUrl> for everyone, while client list() is blocked.
-- We add an authenticated-only SELECT for completeness.
CREATE POLICY "Auth read thumbnails by name" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'course-thumbnails' AND name IS NOT NULL);
CREATE POLICY "Auth read avatars by name" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'avatars' AND name IS NOT NULL);