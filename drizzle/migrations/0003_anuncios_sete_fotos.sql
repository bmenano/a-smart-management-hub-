ALTER TABLE public.anuncios
  ADD COLUMN fotos text[] NOT NULL DEFAULT '{}';

UPDATE public.anuncios
SET fotos = ARRAY[foto]
WHERE foto <> '';
