import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useHydrated, useNavigate } from "@tanstack/react-router";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useServerFn } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";
import { ITENS_INICIAIS, type Item } from "./catalog";
import {
  ativarTopFn,
  atualizarPerfilFn,
  apagarAnuncioFn,
  baixarPrecoFn,
  comprarAnuncioFn,
  comprarExtraFn,
  definirGuardadoFn,
  definirPlanoFn,
  editarAnuncioFn,
  enviarMensagemFn,
  enviarPropostaFn,
  marcarVendidoFn,
  type DadosEdicaoAnuncio,
  type MensagemDto,
  publicarAnuncioFn,
  type PerfilDto,
  type ResultadoPublicar,
} from "./loja.functions";
import {
  anunciosQueryOptions,
  authUserQueryOptions,
  contaQueryOptions,
  mensagensQueryOptions,
} from "./queries";
import type { Plano } from "./regras";

export type NovoAnuncio = Pick<
  Item,
  "titulo" | "categoria" | "sub" | "preco" | "zona" | "local" | "foto" | "fotos"
>;
export type Proposta = { itemId: string; valor: number };
export type { ResultadoPublicar };
export type Utilizador = { id: string; email: string };

type Loja = {
  utilizador: Utilizador | null;
  perfil: PerfilDto | null;
  itens: Item[];
  aCarregar: boolean;
  guardados: string[];
  propostas: Proposta[];
  mensagens: MensagemDto[];
  enviarMensagem: (itemId: string, texto: string, destinatarioId?: string) => Promise<void>;
  extras: number;
  plano: Plano;
  escuro: boolean;
  ativos: number;
  publicar: (a: NovoAnuncio) => Promise<ResultadoPublicar>;
  editarAnuncio: (itemId: string, dados: DadosEdicaoAnuncio) => Promise<void>;
  apagarAnuncio: (itemId: string) => Promise<void>;
  alternarGuardado: (id: string) => Promise<void>;
  definirGuardado: (id: string, guardado: boolean) => Promise<void>;
  propor: (itemId: string, valor: number) => Promise<void>;
  comprar: (id: string) => Promise<void>;
  marcarVendido: (id: string) => Promise<void>;
  baixar10: (id: string) => Promise<void>;
  ativarTop: (id: string) => Promise<void>;
  comprarExtra: () => Promise<void>;
  definirPlano: (p: "base" | "pro") => Promise<void>;
  atualizarPerfil: (dados: { nome: string; avatarPath?: string | null }) => Promise<void>;
  terminarSessao: () => Promise<void>;
  alternarEscuro: () => void;
};

const Ctx = createContext<Loja | null>(null);
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function LojaProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const hydrated = useHydrated();
  const [escuro, setEscuro] = useState(false);
  const [demoGuardados, setDemoGuardados] = useState<string[]>([]);
  const [demoOverrides, setDemoOverrides] = useState<Record<string, Item | null>>({});

  useEffect(() => {
    const guardado = localStorage.getItem("despaxa-escuro") === "1";
    if (guardado) setEscuro(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    document.documentElement.classList.toggle("dark", escuro);
    localStorage.setItem("despaxa-escuro", escuro ? "1" : "0");
  }, [escuro, hydrated]);

  const { data: anunciosBrutos = [], isPending: aCarregar } = useQuery(anunciosQueryOptions);
  const { data: utilizador = null } = useQuery({
    ...authUserQueryOptions,
    enabled: hydrated,
  });

  useEffect(() => {
    if (!hydrated || !utilizador) {
      setDemoGuardados([]);
      return;
    }
    const chave = `despaxa-demo-guardados-${utilizador.id}`;
    const dados = localStorage.getItem(chave);
    try {
      const ids = dados ? (JSON.parse(dados) as unknown) : [];
      setDemoGuardados(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === "string") : []);
    } catch {
      setDemoGuardados([]);
    }
  }, [hydrated, utilizador?.id]);

  useEffect(() => {
    if (!hydrated || !utilizador) {
      setDemoOverrides({});
      return;
    }
    try {
      const parsed = JSON.parse(
        localStorage.getItem(`despaxa-demo-anuncios-${utilizador.id}`) ?? "{}",
      ) as Record<string, unknown>;
      const allowed = new Set(ITENS_INICIAIS.filter((item) => item.meu).map((item) => item.id));
      const valid: Record<string, Item | null> = {};
      for (const [id, value] of Object.entries(parsed)) {
        if (!allowed.has(id)) continue;
        if (value === null) valid[id] = null;
        else if (typeof value === "object" && value !== null && "id" in value && value.id === id) {
          valid[id] = value as Item;
        }
      }
      setDemoOverrides(valid);
    } catch {
      setDemoOverrides({});
    }
  }, [hydrated, utilizador?.id]);

  const { data: conta } = useQuery({
    ...contaQueryOptions,
    enabled: hydrated && Boolean(utilizador),
  });
  const { data: mensagens = [] } = useQuery({
    ...mensagensQueryOptions,
    enabled: hydrated && Boolean(utilizador),
  });

  const publicarRpc = useServerFn(publicarAnuncioFn);
  const editarRpc = useServerFn(editarAnuncioFn);
  const apagarRpc = useServerFn(apagarAnuncioFn);
  const guardarRpc = useServerFn(definirGuardadoFn);
  const proporRpc = useServerFn(enviarPropostaFn);
  const mensagemRpc = useServerFn(enviarMensagemFn);
  const comprarRpc = useServerFn(comprarAnuncioFn);
  const baixarRpc = useServerFn(baixarPrecoFn);
  const vendidoRpc = useServerFn(marcarVendidoFn);
  const topRpc = useServerFn(ativarTopFn);
  const extraRpc = useServerFn(comprarExtraFn);
  const planoRpc = useServerFn(definirPlanoFn);
  const perfilRpc = useServerFn(atualizarPerfilFn);

  const itens = useMemo<Item[]>(
    () =>
      anunciosBrutos.length > 0
        ? anunciosBrutos.map((a) => ({
            ...a,
            meu: Boolean(utilizador && a.vendedorId === utilizador.id),
          }))
        : ITENS_INICIAIS
            .map((item) => (Object.hasOwn(demoOverrides, item.id) ? demoOverrides[item.id] : item))
            .filter((item): item is Item => item !== null),
    [anunciosBrutos, utilizador, demoOverrides],
  );

  const guardados = [...new Set([...(conta?.guardados ?? []), ...demoGuardados])];
  const propostas = conta?.propostas ?? [];
  const extras = conta?.extras ?? 0;
  const plano: Plano = conta?.plano ?? "particular";
  const perfil = conta?.perfil ?? null;
  const ativos = itens.filter((i) => i.meu && !i.vendido).length;

  const refrescar = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["anuncios"] }),
      queryClient.invalidateQueries({ queryKey: ["conta"] }),
    ]);
  }, [queryClient]);

  const terminarSessao = useCallback(async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }, [navigate, queryClient]);

  const atualizarGuardado = async (id: string, guardado: boolean) => {
    if (!utilizador) throw new Error("Entre na sua conta para guardar anúncios.");
    if (!UUID_PATTERN.test(id)) {
      const novos = guardado
        ? [...new Set([...demoGuardados, id])]
        : demoGuardados.filter((itemId) => itemId !== id);
      setDemoGuardados(novos);
      if (utilizador) {
        localStorage.setItem(`despaxa-demo-guardados-${utilizador.id}`, JSON.stringify(novos));
      }
      return;
    }
    await guardarRpc({ data: { itemId: id, guardado } });
    await queryClient.invalidateQueries({ queryKey: ["conta"] });
  };

  const valor = useMemo<Loja>(
    () => ({
      utilizador,
      perfil,
      itens,
      aCarregar,
      guardados,
      propostas,
      mensagens,
      enviarMensagem: async (itemId, texto, destinatarioId) => {
        await mensagemRpc({
          data: destinatarioId ? { itemId, texto, destinatarioId } : { itemId, texto },
        });
        await queryClient.invalidateQueries({ queryKey: ["mensagens"] });
      },
      extras,
      plano,
      escuro,
      ativos,
      publicar: async (a) => {
        const res = await publicarRpc({ data: a });
        if (res.ok) await refrescar();
        return res;
      },
      editarAnuncio: async (itemId, dados) => {
        if (!UUID_PATTERN.test(itemId)) {
          const original = itens.find((item) => item.id === itemId);
          if (!utilizador || !original || !original.meu) throw new Error("Anúncio não encontrado.");
          const fotosOriginais = original.fotos?.length
            ? original.fotos
            : original.foto
              ? [original.foto]
              : [];
          const fotos = [
            ...dados.fotosMantidas
              .map((index) => fotosOriginais[index])
              .filter((foto): foto is string => Boolean(foto)),
            ...dados.fotosNovas,
          ];
          const atualizado: Item = {
            ...original,
            titulo: dados.titulo,
            categoria: dados.categoria,
            sub: dados.sub,
            preco: dados.preco,
            zona: dados.zona,
            local: dados.local,
            foto: fotos[0] ?? "",
            fotos,
          };
          const overrides = { ...demoOverrides, [itemId]: atualizado };
          setDemoOverrides(overrides);
          localStorage.setItem(`despaxa-demo-anuncios-${utilizador.id}`, JSON.stringify(overrides));
          return;
        }
        await editarRpc({ data: { itemId, ...dados } });
        await refrescar();
      },
      apagarAnuncio: async (itemId) => {
        if (!UUID_PATTERN.test(itemId)) {
          if (!utilizador) throw new Error("Entre na sua conta para apagar anúncios.");
          const overrides = { ...demoOverrides, [itemId]: null };
          setDemoOverrides(overrides);
          localStorage.setItem(`despaxa-demo-anuncios-${utilizador.id}`, JSON.stringify(overrides));
          return;
        }
        await apagarRpc({ data: { itemId } });
        await refrescar();
      },
      alternarGuardado: async (id) => atualizarGuardado(id, !guardados.includes(id)),
      definirGuardado: atualizarGuardado,
      propor: async (itemId, v) => {
        await proporRpc({ data: { itemId, valor: v } });
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: ["conta"] }),
          queryClient.invalidateQueries({ queryKey: ["mensagens"] }),
        ]);
      },
      comprar: async (id) => {
        await comprarRpc({ data: { itemId: id } });
        await refrescar();
      },
      marcarVendido: async (id) => {
        await vendidoRpc({ data: { itemId: id } });
        await refrescar();
      },
      baixar10: async (id) => {
        await baixarRpc({ data: { itemId: id } });
        await refrescar();
      },
      ativarTop: async (id) => {
        await topRpc({ data: { itemId: id } });
        await refrescar();
      },
      comprarExtra: async () => {
        await extraRpc();
        await queryClient.invalidateQueries({ queryKey: ["conta"] });
      },
      definirPlano: async (p) => {
        await planoRpc({ data: { plano: p } });
        await queryClient.invalidateQueries({ queryKey: ["conta"] });
      },
      atualizarPerfil: async (dados) => {
        await perfilRpc({ data: dados });
        await refrescar();
      },
      terminarSessao,
      alternarEscuro: () => setEscuro((e) => !e),
    }),
    [
      utilizador,
      perfil,
      itens,
      aCarregar,
      guardados,
      propostas,
      mensagens,
      demoGuardados,
      demoOverrides,
      atualizarGuardado,
      extras,
      plano,
      escuro,
      ativos,
      publicarRpc,
      editarRpc,
      apagarRpc,
      guardarRpc,
      proporRpc,
      mensagemRpc,
      comprarRpc,
      baixarRpc,
      vendidoRpc,
      topRpc,
      extraRpc,
      planoRpc,
      perfilRpc,
      refrescar,
      terminarSessao,
      queryClient,
    ],
  );

  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useLoja(): Loja {
  const v = useContext(Ctx);
  if (!v) throw new Error("useLoja fora do LojaProvider");
  return v;
}
