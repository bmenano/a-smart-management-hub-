import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { listarAnuncios, listarMensagensFn, obterDadosUtilizador } from "@/lib/loja.functions";

export const anunciosQueryOptions = queryOptions({
  queryKey: ["anuncios"],
  queryFn: () => listarAnuncios(),
  staleTime: 30_000,
});

export const authUserQueryOptions = queryOptions({
  queryKey: ["auth-user"],
  queryFn: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) return null;
    return { id: data.user.id, email: data.user.email ?? "" };
  },
  staleTime: 60_000,
});

export const contaQueryOptions = queryOptions({
  queryKey: ["conta"],
  queryFn: () => obterDadosUtilizador(),
  staleTime: 30_000,
});

export const mensagensQueryOptions = queryOptions({
  queryKey: ["mensagens"],
  queryFn: () => listarMensagensFn(),
  staleTime: 15_000,
});