import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { Checkout, type Pagamento } from "@/components/Checkout";
import { EditAnuncioDialog } from "@/components/EditAnuncioDialog";
import { ItemCard } from "@/components/ItemCard";
import { ItemImage } from "@/components/ItemImage";
import { OfferDialog } from "@/components/OfferDialog";
import { TopBadge } from "@/components/Pills";
import { Planos } from "@/components/Planos";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { euros, type Item } from "@/lib/catalog";
import { LIMITE_PARTICULAR, PLANOS, PRECO_TOP_24H } from "@/lib/regras";
import { useLoja } from "@/lib/store";

export const Route = createFileRoute("/perfil")({
  head: () => ({
    meta: [
      { title: "Perfil — despaXa." },
      {
        name: "description",
        content:
          "Gira os seus anúncios, destaques Top 24h, artigos guardados e planos de loja na despaXa.",
      },
      { property: "og:title", content: "Perfil — despaXa." },
      {
        property: "og:description",
        content:
          "Gira os seus anúncios, destaques Top 24h, artigos guardados e planos de loja na despaXa.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Perfil,
});

function Perfil() {
  const {
    itens,
    guardados,
    propostas,
    ativos,
    extras,
    plano,
    baixar10,
    apagarAnuncio,
    ativarTop,
  } = useLoja();
  const [pagamento, setPagamento] = useState<Pagamento | null>(null);
  const [aberto, setAberto] = useState<Item | null>(null);
  const [aEditar, setAEditar] = useState<Item | null>(null);
  const [aApagar, setAApagar] = useState<Item | null>(null);

  const meus = itens.filter((i) => i.meu);
  const favoritos = itens.filter((i) => guardados.includes(i.id) && !i.vendido);
  const nomePlano = PLANOS.find((p) => p.id === plano)?.nome ?? "Particular";

  return (
    <div className="grid gap-8">
      <div className="grid gap-4 rounded-3xl border border-border bg-card p-5 shadow-soft sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="grid gap-1">
          <h1 className="font-display text-3xl md:text-4xl">O meu perfil</h1>
          <p className="text-muted-foreground">
            Conta {nomePlano} ·{" "}
            {plano === "particular"
              ? `${ativos} de ${LIMITE_PARTICULAR + extras} anúncios ativos`
              : `${ativos} anúncios ativos, sem limite`}
          </p>
        </div>
        <Button variant="cta" size="xl" asChild>
          <Link to="/publicar">Publicar artigo</Link>
        </Button>
      </div>

      <section className="grid gap-3" aria-labelledby="t-meus">
        <h2 id="t-meus" className="font-display text-2xl">
          Os meus anúncios
        </h2>
        {meus.length === 0 && (
          <p className="text-muted-foreground">Ainda não publicou nenhum artigo.</p>
        )}
        <ul className="grid gap-3 lg:grid-cols-2">
          {meus.map((i) => (
            <li
              key={i.id}
              data-testid={`anuncio-${i.id}`}
              className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-4 rounded-3xl border border-border bg-card p-3 shadow-soft"
            >
              <ItemImage
                src={i.foto}
                alt={i.titulo}
                className="aspect-square w-full rounded-2xl object-cover"
              />
              <div className="grid min-w-0 content-between gap-2">
                <div>
                  <h3 className="truncate font-semibold">{i.titulo}</h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-display text-xl">{euros(i.preco)}</p>
                    {i.top && <TopBadge />}
                    {i.vendido && (
                      <span className="rounded-full bg-foreground px-2.5 py-1 text-xs font-bold text-background">
                        Vendido
                      </span>
                    )}
                  </div>
                </div>
                {!i.vendido && (
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="pill"
                      size="sm"
                      disabled={i.top}
                      onClick={() =>
                        setPagamento({
                          titulo: `Top 24h — ${i.titulo}`,
                          valor: PRECO_TOP_24H,
                          aoPagar: () => {
                            ativarTop(i.id);
                            toast.success("Anúncio em destaque durante 24h");
                          },
                        })
                      }
                    >
                      ★ Top 24h · {euros(PRECO_TOP_24H)}
                    </Button>
                    <Button
                      variant="pill"
                      size="sm"
                      onClick={() => {
                        baixar10(i.id);
                        toast.success("Preço reduzido em 10%");
                      }}
                    >
                      -10%
                    </Button>
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <Button variant="pill" size="sm" onClick={() => setAEditar(i)}>
                    <Pencil /> Editar anúncio
                  </Button>
                  <Button variant="pill" size="sm" onClick={() => setAApagar(i)}>
                    <Trash2 /> Apagar anúncio
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid gap-3" aria-labelledby="t-guardados">
        <h2 id="t-guardados" className="font-display text-2xl">
          Guardados
        </h2>
        {favoritos.length === 0 ? (
          <p className="text-muted-foreground">
            Guarde artigos na Montra ou no Radar para os ver aqui.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-5 lg:grid-cols-4">
            {favoritos.map((i) => (
              <ItemCard key={i.id} item={i} onAbrir={() => setAberto(i)} />
            ))}
          </div>
        )}
      </section>

      {propostas.length > 0 && (
        <section className="grid gap-3" aria-labelledby="t-propostas">
          <h2 id="t-propostas" className="font-display text-2xl">
            Propostas enviadas
          </h2>
          <ul className="grid gap-2">
            {propostas.map((p) => {
              const item = itens.find((i) => i.id === p.itemId);
              return item ? (
                <li key={p.itemId}>
                  <Link
                    to="/chat"
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-full border border-border bg-card px-5 py-3 transition-colors hover:border-foreground/40"
                  >
                    <span className="truncate font-semibold">{item.titulo}</span>
                    <span className="font-display">
                      {euros(p.valor)}{" "}
                      <span className="text-sm font-normal text-muted-foreground">
                        · ver no chat
                      </span>
                    </span>
                  </Link>
                </li>
              ) : null;
            })}
          </ul>
        </section>
      )}

      <section className="grid gap-3" aria-labelledby="t-planos">
        <h2 id="t-planos" className="font-display text-2xl">
          Vender mais
        </h2>
        <Planos pagar={setPagamento} />
      </section>

      <OfferDialog item={aberto} onFechar={() => setAberto(null)} />
      <EditAnuncioDialog item={aEditar} onClose={() => setAEditar(null)} />
      <AlertDialog open={aApagar !== null} onOpenChange={(open) => !open && setAApagar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar anúncio?</AlertDialogTitle>
            <AlertDialogDescription>
              {aApagar ? `O anúncio “${aApagar.titulo}” será apagado permanentemente.` : "Esta ação não pode ser desfeita."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-white hover:bg-destructive/90"
              onClick={(event) => {
                event.preventDefault();
                if (!aApagar) return;
                void apagarAnuncio(aApagar.id)
                  .then(() => {
                    toast.success("Anúncio apagado");
                    setAApagar(null);
                  })
                  .catch((error: unknown) =>
                    toast.error(error instanceof Error ? error.message : "Não foi possível apagar o anúncio."),
                  );
              }}
            >
              Apagar anúncio
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <Checkout pagamento={pagamento} onFechar={() => setPagamento(null)} />
    </div>
  );
}
