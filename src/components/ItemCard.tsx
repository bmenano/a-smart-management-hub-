import { useNavigate } from "@tanstack/react-router";
import { Heart } from "lucide-react";
import { toast } from "sonner";

import { ItemImage } from "@/components/ItemImage";
import { TopBadge, ZonaPill } from "@/components/Pills";
import { euros, pilhaZona, type Item } from "@/lib/catalog";
import { useLoja } from "@/lib/store";
import { cn } from "@/lib/utils";

export function ItemCard({
  item,
  prioridade,
  onAbrir,
}: {
  item: Item;
  prioridade?: boolean;
  onAbrir: () => void;
}) {
  const { guardados, alternarGuardado, utilizador } = useLoja();
  const navigate = useNavigate();
  const guardado = guardados.includes(item.id);

  const guardar = () => {
    if (!utilizador) {
      toast("Entre na sua conta para guardar artigos.", {
        action: { label: "Entrar", onClick: () => void navigate({ to: "/auth" }) },
      });
      return;
    }
    void alternarGuardado(item.id).catch(() =>
      toast.error("Não foi possível atualizar os guardados."),
    );
  };

  return (
    <article className="relative overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
      <button
        type="button"
        onClick={onAbrir}
        disabled={item.meu}
        className="block w-full cursor-pointer text-left disabled:cursor-default"
        aria-label={`${item.titulo}, ${euros(item.preco)}`}
      >
        <div className="relative">
          <ItemImage
            src={item.foto}
            alt={item.titulo}
            prioridade={prioridade ?? false}
            className="aspect-square w-full object-cover"
          />
          {item.top && (
            <span className="absolute top-2.5 left-2.5">
              <TopBadge />
            </span>
          )}
        </div>
        <div className="grid gap-2 p-3">
          <h3 className="line-clamp-2 min-h-10 text-sm leading-5 font-semibold">{item.titulo}</h3>
          <p className="font-display text-xl">{euros(item.preco)}</p>
          <ZonaPill className="w-fit">{item.meu ? "O seu anúncio" : pilhaZona(item)}</ZonaPill>
          {item.vendedorNome && !item.meu && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              {item.vendedorAvatar ? (
                <img
                  src={item.vendedorAvatar}
                  alt=""
                  className="size-4 rounded-full object-cover"
                />
              ) : (
                <span className="grid size-4 place-items-center rounded-full bg-muted text-[10px] font-bold text-foreground">
                  {item.vendedorNome.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="truncate">{item.vendedorNome}</span>
            </div>
          )}
        </div>
      </button>
      {!item.meu && (
        <button
          type="button"
          onClick={guardar}
          aria-pressed={guardado}
          aria-label={guardado ? `Remover ${item.titulo} dos guardados` : `Guardar ${item.titulo}`}
          className="absolute top-2.5 right-2.5 grid size-9 cursor-pointer place-items-center rounded-full border border-border bg-card transition-transform active:scale-90"
        >
          <Heart className={cn("size-4", guardado && "fill-cta-to text-cta-to")} />
        </button>
      )}
    </article>
  );
}
