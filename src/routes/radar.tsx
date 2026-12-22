import { createFileRoute, Link } from "@tanstack/react-router";
import { Heart, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { ItemImage } from "@/components/ItemImage";
import { OfferDialog } from "@/components/OfferDialog";
import { TopBadge, ZonaPill } from "@/components/Pills";
import { Button } from "@/components/ui/button";
import { categoriaPorId, euros, pilhaZona, type Item } from "@/lib/catalog";
import { useLoja } from "@/lib/store";

export const Route = createFileRoute("/radar")({
  head: () => ({
    meta: [
      { title: "Radar — despaXa." },
      {
        name: "description",
        content:
          "Descubra achados perto de si: arraste para guardar ou passar, e faça uma proposta num toque.",
      },
      { property: "og:title", content: "Radar — despaXa." },
      {
        property: "og:description",
        content:
          "Descubra achados perto de si: arraste para guardar ou passar, e faça uma proposta num toque.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RadarPage,
});

type Decisao = { id: string; acao: "guardar" | "passar" };
const LIMIAR = 110;

function RadarPage() {
  const { itens, definirGuardado } = useLoja();
  const [historico, setHistorico] = useState<Decisao[]>([]);
  const [dx, setDx] = useState(0);
  const [arrastar, setArrastar] = useState(false);
  const [aGuardar, setAGuardar] = useState(false);
  const [proposta, setProposta] = useState<Item | null>(null);
  const inicio = useRef(0);

  const vistos = new Set(historico.map((h) => h.id));
  const fila = itens.filter((i) => !i.meu && !i.vendido && !vistos.has(i.id));
  const atual = fila[0];
  const seguinte = fila[1];

  const decidir = async (acao: Decisao["acao"]) => {
    const item = atual;
    if (!item || aGuardar) return;
    if (acao === "guardar") {
      setAGuardar(true);
      try {
        await definirGuardado(item.id, true);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Não foi possível guardar o anúncio.");
        setDx(0);
        setAGuardar(false);
        return;
      }
      setAGuardar(false);
    }
    setHistorico((h) => [...h, { id: item.id, acao }]);
    setDx(0);
  };
  const largar = () => {
    if (!arrastar) return;
    setArrastar(false);
    if (dx > LIMIAR) void decidir("guardar");
    else if (dx < -LIMIAR) void decidir("passar");
    else setDx(0);
  };

  return (
    <div className="mx-auto grid max-w-md gap-5">
      <div className="relative aspect-[3/4] w-full">
        {seguinte && (
          <div
            className="absolute inset-0 scale-95 overflow-hidden rounded-[2rem] border border-border bg-card opacity-70 shadow-soft"
            aria-hidden
          >
            <ItemImage src={seguinte.foto} alt="" className="size-full object-cover" />
          </div>
        )}
        {atual ? (
          <article
            data-testid="radar-cartao"
            aria-label={atual.titulo}
            className="absolute inset-0 cursor-grab touch-pan-y overflow-hidden rounded-[2rem] border border-border bg-card shadow-soft select-none active:cursor-grabbing"
            style={{
              transform: `translateX(${dx}px) rotate(${dx / 22}deg)`,
              transition: arrastar ? "none" : "transform 0.25s ease",
            }}
            onPointerDown={(e) => {
              inicio.current = e.clientX;
              setArrastar(true);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => arrastar && setDx(e.clientX - inicio.current)}
            onPointerUp={largar}
            onPointerCancel={largar}
          >
            <ItemImage
              src={atual.foto}
              alt={atual.titulo}
              prioridade
              className="size-full object-cover"
            />
            <span
              aria-hidden
              className="absolute top-5 left-5 rotate-[-10deg] rounded-full border-2 border-live bg-card px-4 py-1.5 font-display text-lg text-live"
              style={{ opacity: Math.max(0, Math.min(1, dx / LIMIAR)) }}
            >
              GUARDAR ♥
            </span>
            <span
              aria-hidden
              className="absolute top-5 right-5 rotate-[10deg] rounded-full border-2 border-destructive bg-card px-4 py-1.5 font-display text-lg text-destructive"
              style={{ opacity: Math.max(0, Math.min(1, -dx / LIMIAR)) }}
            >
              PASSAR ✕
            </span>
            <div className="absolute inset-x-3 bottom-3 grid gap-2 rounded-3xl border border-border bg-card/95 p-4 backdrop-blur-md">
              <div className="flex flex-wrap items-center gap-2">
                {atual.top && <TopBadge />}
                <ZonaPill>{pilhaZona(atual)}</ZonaPill>
              </div>
              <h2 className="font-display text-xl leading-snug">{atual.titulo}</h2>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2">
                <p className="truncate text-sm text-muted-foreground">
                  {categoriaPorId(atual.categoria)?.nome} · {atual.sub}
                </p>
                <p className="font-display text-2xl">{euros(atual.preco)}</p>
              </div>
            </div>
          </article>
        ) : (
          <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 rounded-[2rem] border border-border bg-card p-8 text-center shadow-soft">
            <p className="font-display text-2xl">Viu tudo por hoje</p>
            <p className="text-muted-foreground">
              Não há mais achados no seu radar. Desfaça a última escolha ou volte à Montra.
            </p>
            <Button variant="cta" size="xl" asChild>
              <Link to="/">Ver a Montra</Link>
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Button variant="pill" size="xl" onClick={() => void decidir("passar")} disabled={!atual || aGuardar}>
          <X /> Passar
        </Button>
        <Button variant="pill" size="xl" onClick={() => void decidir("guardar")} disabled={!atual || aGuardar}>
          <Heart /> {aGuardar ? "A guardar…" : "Guardar"}
        </Button>
        <Button
          variant="cta"
          size="xl"
          onClick={() => atual && setProposta(atual)}
          disabled={!atual}
        >
          Propor
        </Button>
      </div>

      <OfferDialog item={proposta} onFechar={() => setProposta(null)} />
    </div>
  );
}
