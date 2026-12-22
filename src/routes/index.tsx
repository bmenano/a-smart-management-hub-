import { createFileRoute } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useState } from "react";
import { z } from "zod";

import { ItemCard } from "@/components/ItemCard";
import { OfferDialog } from "@/components/OfferDialog";
import { Chip } from "@/components/Pills";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORIAS, categoriaPorId, type Item } from "@/lib/catalog";
import { ordenar, pesquisar, type Ordenacao } from "@/lib/regras";
import { useLoja } from "@/lib/store";

const ORDENS: { id: Ordenacao; nome: string }[] = [
  { id: "recentes", nome: "Mais recentes" },
  { id: "preco-asc", nome: "Preço: mais baixo" },
  { id: "preco-desc", nome: "Preço: mais alto" },
  { id: "perto", nome: "Mais perto" },
];
const RAPIDOS = ["bina", "candeeiro", "loiça", "vinis", "vintage", "lote"];

export const Route = createFileRoute("/")({
  validateSearch: z.object({
    q: z.string().optional(),
    cat: z.string().optional(),
    sub: z.string().optional(),
    ord: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Montra — despaXa." },
      {
        name: "description",
        content:
          "Achados locais em segunda mão: decoração, vintage, loiça, móveis e lotes de recheio perto de si.",
      },
      { property: "og:title", content: "Montra — despaXa." },
      {
        property: "og:description",
        content:
          "Achados locais em segunda mão: decoração, vintage, loiça, móveis e lotes de recheio perto de si.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Montra,
});

function Montra() {
  const { q = "", cat, sub, ord } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { itens } = useLoja();
  const [aberto, setAberto] = useState<Item | null>(null);

  const categoria = categoriaPorId(cat);
  const ordem = ORDENS.find((o) => o.id === ord)?.id ?? "recentes";
  const mudar = (novo: {
    q?: string | undefined;
    cat?: string | undefined;
    sub?: string | undefined;
    ord?: string | undefined;
  }) => navigate({ to: ".", search: (prev) => ({ ...prev, ...novo }), replace: true });

  const visiveis = ordenar(
    pesquisar(
      itens.filter(
        (i) =>
          !i.vendido &&
          (!categoria || i.categoria === categoria.id) &&
          (!sub || !categoria || i.sub === sub),
      ),
      q,
    ),
    ordem,
  );

  return (
    <div className="grid gap-5">
      <div className="grid gap-1">
        <h1 className="font-display text-3xl md:text-4xl">Montra</h1>
        <p className="text-muted-foreground">Achados perto de si, prontos a despachar.</p>
      </div>

      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            aria-label="Pesquisar artigos"
            placeholder="Pesquisar: bina, candeeiro, loiça…"
            value={q}
            onChange={(e) => mudar({ q: e.target.value || undefined })}
            className="h-12 w-full rounded-full border border-border bg-card pr-11 pl-11 text-base shadow-soft outline-hidden focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-search-cancel-button]:hidden"
          />
          {q && (
            <button
              type="button"
              aria-label="Limpar pesquisa"
              onClick={() => mudar({ q: undefined })}
              className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full hover:bg-muted"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <Select
          value={ordem}
          onValueChange={(v) => mudar({ ord: v === "recentes" ? undefined : v })}
        >
          <SelectTrigger
            aria-label="Ordenar por"
            className="h-12 w-full rounded-full bg-card px-5 font-semibold shadow-soft"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ORDENS.map((o) => (
              <SelectItem key={o.id} value={o.id}>
                {o.nome}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div
        className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4"
        aria-label="Pesquisas rápidas"
      >
        {RAPIDOS.map((r) => (
          <Chip key={r} ativo={q === r} onClick={() => mudar({ q: q === r ? undefined : r })}>
            {r}
          </Chip>
        ))}
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" aria-label="Categorias">
        <Chip ativo={!categoria} onClick={() => mudar({ cat: undefined, sub: undefined })}>
          Todas
        </Chip>
        {CATEGORIAS.map((c) => (
          <Chip
            key={c.id}
            ativo={categoria?.id === c.id}
            onClick={() => mudar({ cat: c.id, sub: undefined })}
          >
            {c.nome}
          </Chip>
        ))}
      </div>

      {categoria && (
        <div
          className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4"
          aria-label={`Subcategorias de ${categoria.nome}`}
        >
          <Chip ativo={!sub} onClick={() => mudar({ sub: undefined })}>
            Tudo em {categoria.nome}
          </Chip>
          {categoria.subs.map((s) => (
            <Chip key={s} ativo={sub === s} onClick={() => mudar({ sub: s })}>
              {s}
            </Chip>
          ))}
        </div>
      )}

      {visiveis.length === 0 ? (
        <div className="rounded-3xl border border-border bg-card p-10 text-center shadow-soft">
          <p className="font-display text-xl">Sem achados para já</p>
          <p className="mt-1 text-muted-foreground">
            Experimente outra pesquisa ou outra categoria.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
          {visiveis.map((item, i) => (
            <ItemCard
              key={item.id}
              item={item}
              prioridade={i < 4}
              onAbrir={() => setAberto(item)}
            />
          ))}
        </div>
      )}

      <OfferDialog item={aberto} onFechar={() => setAberto(null)} />
    </div>
  );
}
