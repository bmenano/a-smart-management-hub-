import { categoriaPorId, type Item } from "./catalog";

export const LIMITE_PARTICULAR = 8;
export const PRECO_ANUNCIO_EXTRA = 1;
export const PRECO_TOP_24H = 1.5;
export const PLANOS = [
  { id: "base", nome: "Loja Base", preco: 14.9 },
  { id: "pro", nome: "Loja Pro", preco: 29.9 },
] as const;
export type Plano = "particular" | "base" | "pro";

export function normalizar(s: string): string {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function palavras(s: string): string[] {
  return normalizar(s)
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

/** Termos de carros, motas e imóveis — não podem ser anunciados. */
const PROIBIDOS = new Set([
  "carro",
  "carros",
  "automovel",
  "automoveis",
  "viatura",
  "viaturas",
  "carrinha",
  "carrinhas",
  "jipe",
  "jipes",
  "suv",
  "mota",
  "motas",
  "moto",
  "motos",
  "motociclo",
  "motociclos",
  "motorizada",
  "motorizadas",
  "scooter",
  "scooters",
  "ciclomotor",
  "imovel",
  "imoveis",
  "apartamento",
  "apartamentos",
  "moradia",
  "moradias",
  "vivenda",
  "vivendas",
  "terreno",
  "terrenos",
  "arrendamento",
  "arrendar",
  "arrenda",
  "aluga",
  "imobiliaria",
  "t0",
  "t1",
  "t2",
  "t3",
  "t4",
  "t5",
]);

/** Devolve o primeiro termo proibido encontrado no texto, ou null. */
export function termoProibido(texto: string): string | null {
  return palavras(texto).find((p) => PROIBIDOS.has(p)) ?? null;
}

export function precoComDesconto(preco: number): number {
  return Math.round(preco * 90) / 100;
}

export function podePublicar(ativos: number, extras: number, plano: Plano): boolean {
  return plano !== "particular" || ativos < LIMITE_PARTICULAR + extras;
}

const SINONIMOS: string[][] = [
  ["bicicleta", "bina", "bike", "bicla", "bici"],
  ["candeeiro", "candero", "candeiro", "lampada", "abajur", "luminaria"],
  ["loica", "louca", "pratos", "porcelana"],
  ["vinis", "vinil", "lp", "discos", "disco"],
  ["camara", "maquina", "camera"],
  ["casaco", "blusao", "jaqueta"],
  ["cadeira", "cadeiras", "assento"],
  ["livros", "livro"],
  ["telemovel", "smartphone", "telefone"],
  ["sofa", "sofas", "canape"],
];

function lev(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      cur.push(Math.min((prev[j] ?? 0) + 1, (cur[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + custo));
    }
    prev = cur;
  }
  return prev[b.length] ?? 0;
}

const tolerancia = (t: string) => (t.length <= 3 ? 0 : t.length <= 8 ? 1 : 2);

function parecido(palavra: string, termo: string): boolean {
  if (palavra === termo) return true;
  if (termo.length >= 3 && palavra.includes(termo)) return true;
  const tol = tolerancia(termo);
  if (tol === 0) return false;
  return lev(palavra, termo) <= tol || lev(palavra.slice(0, termo.length), termo) <= tol;
}

function alternativas(termo: string): string[] {
  const grupo = SINONIMOS.find((g) =>
    g.some((s) => s === termo || (tolerancia(termo) > 0 && lev(s, termo) <= 1)),
  );
  return grupo ? [termo, ...grupo] : [termo];
}

/** Pesquisa tolerante a gralhas, acentos e sinónimos. */
export function pesquisar<T extends Pick<Item, "titulo" | "categoria" | "sub" | "local">>(
  itens: T[],
  consulta: string,
): T[] {
  const termos = palavras(consulta);
  if (termos.length === 0) return itens;
  return itens.filter((item) => {
    const feno = palavras(
      `${item.titulo} ${categoriaPorId(item.categoria)?.nome ?? ""} ${item.sub} ${item.local}`,
    );
    return termos.every((t) => alternativas(t).some((alt) => feno.some((p) => parecido(p, alt))));
  });
}

export type Ordenacao = "recentes" | "preco-asc" | "preco-desc" | "perto";

/** Ordena a montra; artigos com Top 24h ficam sempre primeiro. */
export function ordenar<T extends Pick<Item, "top" | "preco" | "ordem" | "distanciaM">>(
  itens: T[],
  ord: Ordenacao,
): T[] {
  const cmp = (a: T, b: T) =>
    ord === "preco-asc"
      ? a.preco - b.preco
      : ord === "preco-desc"
        ? b.preco - a.preco
        : ord === "perto"
          ? a.distanciaM - b.distanciaM
          : b.ordem - a.ordem;
  return [...itens].sort((a, b) => Number(b.top) - Number(a.top) || cmp(a, b));
}
