GRANT INSERT, UPDATE, DELETE ON public.anuncios TO authenticated;

CREATE POLICY "Utilizadores publicam os seus anuncios" ON public.anuncios
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Utilizadores editam os seus anuncios" ON public.anuncios
  FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY "Utilizadores apagam os seus anuncios" ON public.anuncios
  FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

-- Desligado: os buckets ficam privados (as fotografias sao servidas por URLs assinadas).
-- INSERT INTO storage.buckets (id, name, public)
-- VALUES ('anuncios', 'anuncios', true), ('avatares', 'avatares', true)
-- ON CONFLICT (id) DO UPDATE SET public = true;

CREATE POLICY "Fotografias publicas de anuncios e avatares" ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id IN ('anuncios', 'avatares'));
