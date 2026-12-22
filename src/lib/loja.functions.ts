import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  podePublicar,
  precoComDesconto,
  termoProibido,
  type Plano,
} from "@/lib/regras";
import {
  assinarCaminhosStorage,
  createPublicSupabase,
  mapearAnuncio,
  resolverUrl,
  type AnuncioRow,
  type ItemDto,
} from "@/lib/loja.server";

export type PerfilDto = {
  id: string;
  nome: string;
  avatarUrl: string | null;
};

export type ContaDto = {
  perfil: PerfilDto;
  plano: Plano;
  extras: number;
  guardados: string[];
  propostas: { itemId: string; valor: number }[];
};

export type ResultadoPublicar =
  | { ok: true; id: string }
  | { ok: false; motivo: "limite" }
  | { ok: false; motivo: "proibido"; termo: string };

export const listarAnuncios = createServerFn({ method: "GET" }).handler(
  async (): Promise<ItemDto[]> => {
    const sb = createPublicSupabase();
    const { data, error } = await sb
      .from("anuncios")
      .select("*, profiles!anuncios_user_id_fkey(nome, avatar_url)")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200);
    if (error) throw new Error("Não foi possível carregar os anúncios.");
    const rows = (data ?? []) as AnuncioRow[];
    const assinadas = await assinarCaminhosStorage(
      rows.flatMap((r) => [r.foto, ...r.fotos, r.profiles?.avatar_url]),
    );
    return rows.map((r) => mapearAnuncio(r, assinadas));
  },
);

export const obterDadosUtilizador = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<ContaDto> => {
    const { supabase, userId } = context;
    const [perfilRes, contaRes, guardadosRes, propostasRes] = await Promise.all([
      supabase.from("profiles").select("id, nome, avatar_url").eq("id", userId).maybeSingle(),
      supabase.from("contas").select("plano, extras").eq("user_id", userId).maybeSingle(),
      supabase.from("guardados").select("anuncio_id").eq("user_id", userId).limit(500),
      supabase
        .from("propostas")
        .select("anuncio_id, valor")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(200),
    ]);

    const avatarRaw = perfilRes.data?.avatar_url ?? null;
    const assinadas = await assinarCaminhosStorage([avatarRaw]);
    const avatarUrl = resolverUrl(avatarRaw, assinadas) || null;
    const planoRaw = contaRes.data?.plano;
    const plano: Plano = planoRaw === "base" || planoRaw === "pro" ? planoRaw : "particular";

    return {
      perfil: {
        id: userId,
        nome: perfilRes.data?.nome ?? "Utilizador",
        avatarUrl,
      },
      plano,
      extras: contaRes.data?.extras ?? 0,
      guardados: (guardadosRes.data ?? []).map((g) => g.anuncio_id),
      propostas: (propostasRes.data ?? []).map((p) => ({
        itemId: p.anuncio_id,
        valor: Number(p.valor),
      })),
    };
  });

const NovoAnuncioSchema = z.object({
  titulo: z.string().trim().min(3).max(120),
  categoria: z.string().min(1).max(60),
  sub: z.string().min(1).max(80),
  preco: z.number().positive().max(1_000_000),
  zona: z.string().min(1).max(120),
  local: z.string().min(1).max(200),
  foto: z.string().max(500).default(""),
  fotos: z.array(z.string().max(500)).max(7).default([]),
});

export const publicarAnuncioFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => NovoAnuncioSchema.parse(d))
  .handler(async ({ data, context }): Promise<ResultadoPublicar> => {
    const termo = termoProibido(data.titulo);
    if (termo) return { ok: false, motivo: "proibido", termo };

    const { supabase, userId } = context;

    const fotos = data.fotos.length ? data.fotos : data.foto ? [data.foto] : [];
    if (fotos.some((foto) => !foto.startsWith(`storage:anuncios/${userId}/`))) {
      throw new Error("Uma das fotografias enviadas é inválida.");
    }
    const foto = fotos[0] ?? "";

    const [contaRes, ativosRes] = await Promise.all([
      supabase.from("contas").select("plano, extras").eq("user_id", userId).maybeSingle(),
      supabase
        .from("anuncios")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("vendido", false),
    ]);

    const planoRaw = contaRes.data?.plano;
    const plano: Plano = planoRaw === "base" || planoRaw === "pro" ? planoRaw : "particular";
    const extras = contaRes.data?.extras ?? 0;
    const ativos = ativosRes.count ?? 0;

    if (!podePublicar(ativos, extras, plano)) {
      return { ok: false, motivo: "limite" };
    }

    const { data: inserido, error } = await supabase
      .from("anuncios")
      .insert({
        user_id: userId,
        titulo: data.titulo,
        categoria: data.categoria,
        sub: data.sub,
        preco: Math.round(data.preco * 100) / 100,
        zona: data.zona,
        local: data.local,
        distancia_m: 0,
        foto,
        fotos,
      })
      .select("id")
      .single();

    if (error || !inserido) throw new Error("Não foi possível publicar o anúncio.");
    return { ok: true, id: inserido.id };
  });

export type DadosEdicaoAnuncio = {
  titulo: string;
  categoria: string;
  sub: string;
  preco: number;
  zona: string;
  local: string;
  fotosMantidas: number[];
  fotosNovas: string[];
};

export const editarAnuncioFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({
      itemId: z.string().uuid(),
      titulo: z.string().trim().min(3).max(120),
      categoria: z.string().min(1).max(60),
      sub: z.string().min(1).max(80),
      preco: z.number().positive().max(1_000_000),
      zona: z.string().trim().min(1).max(120),
      local: z.string().trim().min(1).max(200),
      fotosMantidas: z.array(z.number().int().min(0).max(6)).max(7),
      fotosNovas: z.array(z.string().max(500)).max(7),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    if (data.fotosMantidas.length + data.fotosNovas.length > 7) {
      throw new Error("Cada anúncio pode ter no máximo 7 fotografias.");
    }
    const termo = termoProibido(data.titulo);
    if (termo) throw new Error(`O título contém um termo não permitido: ${termo}.`);
    const { supabase, userId } = context;
    if (data.fotosNovas.some((foto) => !foto.startsWith(`storage:anuncios/${userId}/`))) {
      throw new Error("Uma das fotografias enviadas é inválida.");
    }
    const { data: anuncio, error: erroAnuncio } = await supabase
      .from("anuncios")
      .select("user_id, foto, fotos")
      .eq("id", data.itemId)
      .eq("user_id", userId)
      .maybeSingle();
    if (erroAnuncio || !anuncio || anuncio.user_id !== userId) {
      throw new Error("Anúncio não encontrado.");
    }
    const fotosAtuais = anuncio.fotos.length ? anuncio.fotos : anuncio.foto ? [anuncio.foto] : [];
    if (data.fotosMantidas.some((i) => i >= fotosAtuais.length)) {
      throw new Error("A lista de fotografias está desatualizada. Recarregue o anúncio.");
    }
    const fotos = [
      ...new Set([
        ...data.fotosMantidas
          .map((i) => fotosAtuais[i])
          .filter((foto): foto is string => Boolean(foto)),
        ...data.fotosNovas,
      ]),
    ];
    const { data: atualizado, error } = await supabase
      .from("anuncios")
      .update({
        titulo: data.titulo.trim(),
        categoria: data.categoria,
        sub: data.sub,
        preco: Math.round(data.preco * 100) / 100,
        zona: data.zona.trim(),
        local: data.local.trim(),
        foto: fotos[0] ?? "",
        fotos,
      })
      .eq("id", data.itemId)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error || !atualizado) {
      throw new Error("Não foi possível guardar as alterações do anúncio.");
    }
    return { ok: true };
  });

export const apagarAnuncioFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ itemId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: anuncio, error: erroAnuncio } = await supabase
      .from("anuncios")
      .select("user_id, foto, fotos")
      .eq("id", data.itemId)
      .eq("user_id", userId)
      .maybeSingle();
    if (erroAnuncio || !anuncio || anuncio.user_id !== userId) {
      throw new Error("Anúncio não encontrado.");
    }
    const { data: apagado, error } = await supabase
      .from("anuncios")
      .delete()
      .eq("id", data.itemId)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error || !apagado) throw new Error("Não foi possível apagar o anúncio.");
    const caminhos = [...new Set([anuncio.foto, ...anuncio.fotos])]
      .filter((foto) => foto.startsWith(`storage:anuncios/${userId}/`))
      .map((foto) => foto.slice("storage:anuncios/".length));
    if (caminhos.length) await supabase.storage.from("anuncios").remove(caminhos);
    return { ok: true };
  });

export const definirGuardadoFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ itemId: z.string().uuid(), guardado: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    if (data.guardado) {
      const { error } = await supabase
        .from("guardados")
        .upsert({ user_id: userId, anuncio_id: data.itemId }, { onConflict: "user_id,anuncio_id" });
      if (error) throw new Error("Não foi possível guardar o artigo.");
    } else {
      const { error } = await supabase
        .from("guardados")
        .delete()
        .eq("user_id", userId)
        .eq("anuncio_id", data.itemId);
      if (error) throw new Error("Não foi possível remover o artigo dos guardados.");
    }
    return { ok: true };
  });

export const enviarPropostaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z.object({ itemId: z.string().uuid(), valor: z.number().positive().max(1_000_000) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const valor = Math.round(data.valor * 100) / 100;
    const { data: anuncio } = await supabase
      .from("anuncios")
      .select("user_id, vendido")
      .eq("id", data.itemId)
      .maybeSingle();
    if (!anuncio || !anuncio.user_id || anuncio.vendido) {
      throw new Error("Este anúncio já não está disponível.");
    }
    if (anuncio.user_id === userId) {
      throw new Error("Não pode fazer uma proposta ao seu próprio anúncio.");
    }
    const { error } = await supabase.from("propostas").upsert(
      {
        user_id: userId,
        anuncio_id: data.itemId,
        valor,
      },
      { onConflict: "user_id,anuncio_id" },
    );
    if (error) throw new Error("Não foi possível enviar a proposta.");

    const valorFormatado = valor.toLocaleString("pt-PT", {
      style: "currency",
      currency: "EUR",
    });
    const { error: msgError } = await supabase.from("mensagens").insert({
      anuncio_id: data.itemId,
      remetente_id: userId,
      destinatario_id: anuncio.user_id,
      texto: `Proposta: ${valorFormatado}`,
    });
    if (msgError) throw new Error("Proposta guardada, mas não foi possível enviar para o chat.");
    return { ok: true };
  });

export type MensagemDto = {
  id: string;
  anuncioId: string;
  anuncioTitulo: string;
  remetenteId: string;
  remetenteNome: string;
  destinatarioId: string;
  destinatarioNome: string;
  texto: string;
  createdAt: string;
};

export const listarMensagensFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<MensagemDto[]> => {
    const { supabase, userId } = context;
    const { data, error } = await supabase
      .from("mensagens")
      .select("id, anuncio_id, remetente_id, destinatario_id, texto, created_at")
      .or(`remetente_id.eq.${userId},destinatario_id.eq.${userId}`)
      .order("created_at", { ascending: false })
      .limit(200);
    if (error) throw new Error("Não foi possível carregar as mensagens.");
    const rows = data ?? [];
    const profileIds = [...new Set(rows.flatMap((m) => [m.remetente_id, m.destinatario_id]))];
    const anuncioIds = [...new Set(rows.map((m) => m.anuncio_id))];
    const [profilesRes, anunciosRes] = await Promise.all([
      profileIds.length
        ? supabase.from("profiles").select("id, nome").in("id", profileIds)
        : Promise.resolve({ data: [], error: null }),
      anuncioIds.length
        ? supabase.from("anuncios").select("id, titulo").in("id", anuncioIds)
        : Promise.resolve({ data: [], error: null }),
    ]);
    const nomes = new Map((profilesRes.data ?? []).map((p) => [p.id, p.nome]));
    const titulos = new Map((anunciosRes.data ?? []).map((a) => [a.id, a.titulo]));
    return rows.map((m) => ({
      id: m.id,
      anuncioId: m.anuncio_id,
      anuncioTitulo: titulos.get(m.anuncio_id) ?? "Anúncio removido",
      remetenteId: m.remetente_id,
      remetenteNome: nomes.get(m.remetente_id) ?? "Utilizador",
      destinatarioId: m.destinatario_id,
      destinatarioNome: nomes.get(m.destinatario_id) ?? "Utilizador",
      texto: m.texto,
      createdAt: m.created_at,
    }));
  });

export const enviarMensagemFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        itemId: z.string().uuid(),
        texto: z.string().trim().min(1).max(2000),
        destinatarioId: z.string().uuid().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: anuncio } = await supabase
      .from("anuncios")
      .select("user_id, vendido")
      .eq("id", data.itemId)
      .maybeSingle();
    if (!anuncio || !anuncio.user_id) {
      throw new Error("Este anúncio já não está disponível.");
    }

    let destinatarioId: string;
    if (anuncio.user_id === userId) {
      if (!data.destinatarioId || data.destinatarioId === userId) {
        throw new Error("Não pode enviar uma mensagem para si próprio.");
      }
      const { data: conversaExistente } = await supabase
        .from("mensagens")
        .select("id")
        .eq("anuncio_id", data.itemId)
        .or(`remetente_id.eq.${data.destinatarioId},destinatario_id.eq.${data.destinatarioId}`)
        .limit(1);
      if (!conversaExistente?.length) {
        throw new Error("Só pode responder a utilizadores que contactaram este anúncio.");
      }
      destinatarioId = data.destinatarioId;
    } else {
      if (anuncio.vendido) {
        const { data: conversaExistente } = await supabase
          .from("mensagens")
          .select("id")
          .eq("anuncio_id", data.itemId)
          .or(`remetente_id.eq.${userId},destinatario_id.eq.${userId}`)
          .limit(1);
        if (!conversaExistente?.length) {
          throw new Error("Este anúncio já não está disponível.");
        }
      }
      destinatarioId = anuncio.user_id;
    }

    const { error } = await supabase.from("mensagens").insert({
      anuncio_id: data.itemId,
      remetente_id: userId,
      destinatario_id: destinatarioId,
      texto: data.texto.trim(),
    });
    if (error) throw new Error("Não foi possível enviar a mensagem.");
    return { ok: true };
  });

export const comprarAnuncioFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ itemId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("anuncios")
      .select("id, user_id, vendido")
      .eq("id", data.itemId)
      .maybeSingle();
    if (!row || row.vendido) throw new Error("Artigo indisponível.");
    if (row.user_id === userId) throw new Error("Não pode comprar o seu próprio anúncio.");
    const { data: atualizado, error } = await supabase
      .from("anuncios")
      .update({ vendido: true, top_ate: null })
      .eq("id", data.itemId)
      .eq("vendido", false)
      .neq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error || !atualizado) throw new Error("Não foi possível concluir a compra.");
    return { ok: true };
  });

export const baixarPrecoFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ itemId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: row } = await supabase
      .from("anuncios")
      .select("id, user_id, preco, vendido")
      .eq("id", data.itemId)
      .eq("user_id", userId)
      .maybeSingle();
    if (!row || row.user_id !== userId || row.vendido) {
      throw new Error("Anúncio não encontrado.");
    }
    const novo = precoComDesconto(Number(row.preco));
    if (novo <= 0) throw new Error("O preço já está no mínimo.");
    const { data: atualizado, error } = await supabase
      .from("anuncios")
      .update({ preco: novo })
      .eq("id", data.itemId)
      .eq("user_id", userId)
      .eq("vendido", false)
      .select("id")
      .maybeSingle();
    if (error || !atualizado) throw new Error("Não foi possível reduzir o preço.");
    return { ok: true, preco: novo };
  });

export const marcarVendidoFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ itemId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: atualizado, error } = await supabase
      .from("anuncios")
      .update({ vendido: true, top_ate: null })
      .eq("id", data.itemId)
      .eq("user_id", userId)
      .select("id")
      .maybeSingle();
    if (error || !atualizado) throw new Error("Não foi possível marcar como vendido.");
    return { ok: true };
  });

export const ativarTopFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ itemId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const ate = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const { data: atualizado, error } = await supabase
      .from("anuncios")
      .update({ top_ate: ate })
      .eq("id", data.itemId)
      .eq("user_id", userId)
      .eq("vendido", false)
      .select("id")
      .maybeSingle();
    if (error || !atualizado) throw new Error("Não foi possível ativar o destaque.");
    return { ok: true };
  });

export const comprarExtraFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: conta } = await supabase
      .from("contas")
      .select("extras")
      .eq("user_id", userId)
      .maybeSingle();
    const proximo = (conta?.extras ?? 0) + 1;
    const { error } = await supabase
      .from("contas")
      .upsert({ user_id: userId, extras: proximo }, { onConflict: "user_id" });
    if (error) throw new Error("Não foi possível acrescentar o espaço extra.");
    return { ok: true, extras: proximo };
  });

export const definirPlanoFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ plano: z.enum(["base", "pro"]) }).parse(d))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { error } = await supabase
      .from("contas")
      .upsert({ user_id: userId, plano: data.plano }, { onConflict: "user_id" });
    if (error) throw new Error("Não foi possível atualizar o plano.");
    return { ok: true };
  });

export const atualizarPerfilFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) =>
    z
      .object({
        nome: z.string().trim().min(2).max(60),
        avatarPath: z.string().max(400).nullable().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const patch: { nome: string; avatar_url?: string | null } = { nome: data.nome };
    if (data.avatarPath !== undefined) {
      if (
        data.avatarPath !== null &&
        !data.avatarPath.startsWith(`storage:avatares/${userId}/`)
      ) {
        throw new Error("Fotografia inválida.");
      }
      patch.avatar_url = data.avatarPath;
    }
    const { error } = await supabase.from("profiles").update(patch).eq("id", userId);
    if (error) throw new Error("Não foi possível guardar o perfil.");
    return { ok: true };
  });