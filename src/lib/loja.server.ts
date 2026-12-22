import { createClient } from "@supabase/supabase-js";

import { createMockSupabaseClient } from "@/integrations/supabase/mock";
import type { Database } from "@/integrations/supabase/types";

export type ItemDto = {
  id: string;
  titulo: string;
  categoria: string;
  sub: string;
  preco: number;
  zona: string;
  local: string;
  distanciaM: number;
  foto: string;
  fotos: string[];
  top: boolean;
  vendido: boolean;
  ordem: number;
  vendedorId: string | null;
  vendedorNome: string | null;
  vendedorAvatar: string | null;
};

const STORAGE_PREFIX = "storage:";

export function createPublicSupabase() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return createMockSupabaseClient();
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function normalizarOrigemBrowser(signedUrl: string): string {
  const serverUrl = process.env["SUPABASE_URL"];
  const browserUrl = process.env["VITE_SUPABASE_URL"];
  if (serverUrl && browserUrl && serverUrl !== browserUrl && signedUrl.startsWith(serverUrl)) {
    return browserUrl + signedUrl.slice(serverUrl.length);
  }
  return signedUrl;
}

export async function assinarCaminhosStorage(
  valores: (string | null | undefined)[],
): Promise<Map<string, string>> {
  const mapa = new Map<string, string>();
  const porBucket = new Map<string, Set<string>>();

  for (const v of valores) {
    if (!v || !v.startsWith(STORAGE_PREFIX)) continue;
    const resto = v.slice(STORAGE_PREFIX.length);
    const barra = resto.indexOf("/");
    if (barra <= 0) continue;
    const bucket = resto.slice(0, barra);
    const caminho = resto.slice(barra + 1);
    if (!caminho) continue;
    const set = porBucket.get(bucket) ?? new Set<string>();
    set.add(caminho);
    porBucket.set(bucket, set);
  }

  if (porBucket.size === 0) return mapa;

  const supabase = createPublicSupabase();
  for (const [bucket, caminhos] of porBucket.entries()) {
    const { data } = await supabase.storage.from(bucket).createSignedUrls([...caminhos], 3600);
    for (const linha of data ?? []) {
      if (!linha.path || !linha.signedUrl) continue;
      mapa.set(`${STORAGE_PREFIX}${bucket}/${linha.path}`, normalizarOrigemBrowser(linha.signedUrl));
    }
  }
  return mapa;
}

export function resolverUrl(
  valor: string | null | undefined,
  assinadas: Map<string, string>,
): string {
  if (!valor) return "";
  if (valor.startsWith(STORAGE_PREFIX)) return assinadas.get(valor) ?? "";
  return valor;
}

export type AnuncioRow = Database["public"]["Tables"]["anuncios"]["Row"] & {
  profiles: { nome: string; avatar_url: string | null } | null;
};

export function mapearAnuncio(row: AnuncioRow, assinadas: Map<string, string>): ItemDto {
  const top = Boolean(row.top_ate && new Date(row.top_ate).getTime() > Date.now());
  const avatar = resolverUrl(row.profiles?.avatar_url, assinadas);
  return {
    id: row.id,
    titulo: row.titulo,
    categoria: row.categoria,
    sub: row.sub,
    preco: Number(row.preco),
    zona: row.zona,
    local: row.local,
    distanciaM: row.distancia_m,
    foto: resolverUrl(row.foto, assinadas),
    fotos: (row.fotos?.length ? row.fotos : [row.foto]).map((foto) => resolverUrl(foto, assinadas)),
    top,
    vendido: row.vendido,
    ordem: new Date(row.created_at).getTime(),
    vendedorId: row.user_id,
    vendedorNome: row.profiles?.nome ?? null,
    vendedorAvatar: avatar || null,
  };
}