CREATE TABLE public.mensagens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anuncio_id uuid NOT NULL REFERENCES public.anuncios(id) ON DELETE CASCADE,
  remetente_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  destinatario_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  texto text NOT NULL CHECK (char_length(trim(texto)) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (remetente_id <> destinatario_id)
);
CREATE INDEX mensagens_remetente_created_at_idx ON public.mensagens (remetente_id, created_at DESC);
CREATE INDEX mensagens_destinatario_created_at_idx ON public.mensagens (destinatario_id, created_at DESC);
GRANT SELECT, INSERT ON public.mensagens TO authenticated;
GRANT ALL ON public.mensagens TO service_role;
ALTER TABLE public.mensagens ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Ver mensagens enviadas ou recebidas" ON public.mensagens
  FOR SELECT TO authenticated
  USING (remetente_id = (select auth.uid()) OR destinatario_id = (select auth.uid()));
CREATE POLICY "Enviar mensagem ao anunciante" ON public.mensagens
  FOR INSERT TO authenticated
  WITH CHECK (
    remetente_id = (select auth.uid())
    AND EXISTS (
      SELECT 1 FROM public.anuncios a
      WHERE a.id = anuncio_id
        AND a.user_id = destinatario_id
        AND a.user_id <> (select auth.uid())
    )
  );
