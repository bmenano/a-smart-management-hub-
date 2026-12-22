CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nome text NOT NULL,
  avatar_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT UPDATE (nome) ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Perfis visiveis a todos" ON public.profiles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Cada pessoa altera o seu perfil" ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid())) WITH CHECK (id = (select auth.uid()));

CREATE TABLE public.contas (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  plano text NOT NULL DEFAULT 'particular' CHECK (plano IN ('particular', 'base', 'pro')),
  extras integer NOT NULL DEFAULT 0 CHECK (extras >= 0)
);
GRANT SELECT ON public.contas TO authenticated;
GRANT ALL ON public.contas TO service_role;
ALTER TABLE public.contas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Cada pessoa ve a sua conta" ON public.contas FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE TABLE public.anuncios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  titulo text NOT NULL,
  categoria text NOT NULL,
  sub text NOT NULL,
  preco numeric(10,2) NOT NULL CHECK (preco > 0),
  zona text NOT NULL,
  local text NOT NULL,
  distancia_m integer NOT NULL DEFAULT 0,
  foto text NOT NULL DEFAULT '',
  top_ate timestamptz,
  vendido boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX anuncios_user_id_created_at_idx ON public.anuncios (user_id, created_at DESC);
CREATE INDEX anuncios_created_at_idx ON public.anuncios (created_at DESC, id);
GRANT SELECT ON public.anuncios TO anon, authenticated;
GRANT ALL ON public.anuncios TO service_role;
ALTER TABLE public.anuncios ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anuncios visiveis a todos" ON public.anuncios FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.guardados (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  anuncio_id uuid NOT NULL REFERENCES public.anuncios(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, anuncio_id)
);
CREATE INDEX guardados_anuncio_id_idx ON public.guardados (anuncio_id);
GRANT SELECT, INSERT, DELETE ON public.guardados TO authenticated;
GRANT ALL ON public.guardados TO service_role;
ALTER TABLE public.guardados ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Ver os seus guardados" ON public.guardados FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Guardar para si" ON public.guardados FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Remover os seus guardados" ON public.guardados FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.propostas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles(id) ON DELETE CASCADE,
  anuncio_id uuid NOT NULL REFERENCES public.anuncios(id) ON DELETE CASCADE,
  valor numeric(10,2) NOT NULL CHECK (valor > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, anuncio_id)
);
CREATE INDEX propostas_anuncio_id_idx ON public.propostas (anuncio_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.propostas TO authenticated;
GRANT ALL ON public.propostas TO service_role;
ALTER TABLE public.propostas ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Ver as suas propostas" ON public.propostas FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Criar as suas propostas" ON public.propostas FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Alterar as suas propostas" ON public.propostas FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Apagar as suas propostas" ON public.propostas FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE FUNCTION public.handle_new_user() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, nome, avatar_url)
  VALUES (
    NEW.id,
    left(coalesce(
      nullif(trim(NEW.raw_user_meta_data->>'nome'), ''),
      nullif(trim(NEW.raw_user_meta_data->>'full_name'), ''),
      nullif(trim(NEW.raw_user_meta_data->>'name'), ''),
      nullif(split_part(coalesce(NEW.email, ''), '@', 1), ''),
      'Utilizador'
    ), 60),
    coalesce(NEW.raw_user_meta_data->>'avatar_url', NEW.raw_user_meta_data->>'picture')
  )
  ON CONFLICT (id) DO NOTHING;
  INSERT INTO public.contas (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

INSERT INTO public.anuncios (titulo, categoria, sub, preco, zona, local, distancia_m, foto, top_ate, created_at) VALUES
  ('Candeeiro de teto anos 70', 'antiguidades', 'Iluminação Vintage', 45, 'Carnide', 'Carnide, Lisboa', 450, 'https://images.unsplash.com/photo-1513506003901-1e6a229e2d15?auto=format&fit=crop&w=800&h=800&q=70', '2099-01-01', now() - interval '1 hour'),
  ('Loiça Vista Alegre — serviço de 12 pratos', 'loica', 'Serviços de Loiça', 120, 'Benfica', 'Benfica, Lisboa', 1200, 'https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=800&h=800&q=70', NULL, now() - interval '2 hours'),
  ('Bicicleta urbana vintage', 'desporto', 'Bicicletas', 160, 'Alvalade', 'Alvalade, Lisboa', 2300, 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=800&h=800&q=70', '2099-01-01', now() - interval '3 hours'),
  ('Lote 8 vinis jazz & soul', 'livros-musica', 'Vinis e CDs', 60, 'Campo de Ourique', 'Campo de Ourique, Lisboa', 3100, 'https://images.unsplash.com/photo-1483412033650-1015ddeb83d1?auto=format&fit=crop&w=800&h=800&q=70', NULL, now() - interval '4 hours'),
  ('Cadeira escandinava em madeira', 'moveis', 'Cadeiras e Bancos', 75, 'Lumiar', 'Lumiar, Lisboa', 900, 'https://images.unsplash.com/photo-1506439773649-6e0eb8cfb237?auto=format&fit=crop&w=800&h=800&q=70', NULL, now() - interval '5 hours'),
  ('Câmara analógica 35mm', 'fotografia', 'Câmaras Analógicas', 95, 'Arroios', 'Arroios, Lisboa', 4200, 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=800&h=800&q=70', NULL, now() - interval '6 hours'),
  ('Lote livros & decoração retro', 'lotes', 'Lotes de Livros', 35, 'Telheiras', 'Telheiras, Lisboa', 700, 'https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=800&h=800&q=70', NULL, now() - interval '7 hours'),
  ('Casaco de ganga vintage', 'moda', 'Homem', 28, 'Pontinha', 'Pontinha, Odivelas', 1800, 'https://images.unsplash.com/photo-1551537482-f2075a1d41f2?auto=format&fit=crop&w=800&h=800&q=70', NULL, now() - interval '8 hours');