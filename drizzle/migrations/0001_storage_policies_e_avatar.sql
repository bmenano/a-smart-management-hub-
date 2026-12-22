GRANT UPDATE (avatar_url) ON public.profiles TO authenticated;

CREATE POLICY "Utilizadores gerem as suas fotos de anuncios"
ON storage.objects FOR ALL TO authenticated
USING (bucket_id = 'anuncios' AND (storage.foldername(name))[1] = (select auth.uid())::text)
WITH CHECK (bucket_id = 'anuncios' AND (storage.foldername(name))[1] = (select auth.uid())::text);

CREATE POLICY "Utilizadores gerem os seus avatares"
ON storage.objects FOR ALL TO authenticated
USING (bucket_id = 'avatares' AND (storage.foldername(name))[1] = (select auth.uid())::text)
WITH CHECK (bucket_id = 'avatares' AND (storage.foldername(name))[1] = (select auth.uid())::text);