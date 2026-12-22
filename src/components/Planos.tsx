import { toast } from "sonner";

import type { Pagamento } from "@/components/Checkout";
import { Button } from "@/components/ui/button";
import { euros } from "@/lib/catalog";
import { PLANOS, PRECO_ANUNCIO_EXTRA } from "@/lib/regras";
import { useLoja } from "@/lib/store";

/** Opções pagas para publicar mais anúncios: +1 anúncio ou planos de loja. */
export function Planos({ pagar }: { pagar: (p: Pagamento) => void }) {
  const { plano, comprarExtra, definirPlano } = useLoja();
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-3xl border border-border bg-card p-4 shadow-soft">
        <div className="min-w-0">
          <p className="font-display text-lg">Mais um anúncio</p>
          <p className="text-sm text-muted-foreground">
            Um espaço extra para além dos 8 anúncios gratuitos.
          </p>
        </div>
        <Button
          variant="pill"
          onClick={() =>
            pagar({
              titulo: "+1 anúncio",
              valor: PRECO_ANUNCIO_EXTRA,
              aoPagar: async () => {
                await comprarExtra();
                toast.success("Tem mais um espaço para anunciar");
              },
            })
          }
        >
          +1 · {euros(PRECO_ANUNCIO_EXTRA)}
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {PLANOS.map((p) => (
          <div
            key={p.id}
            className="grid gap-3 rounded-3xl border border-border bg-card p-4 shadow-soft"
          >
            <div>
              <p className="font-display text-lg">{p.nome}</p>
              <p className="font-display text-3xl">
                {euros(p.preco)}
                <span className="text-sm text-muted-foreground">/mês</span>
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {p.id === "base"
                  ? "Anúncios sem limite para a sua loja."
                  : "Anúncios sem limite e selo de loja em destaque."}
              </p>
            </div>
            {plano === p.id ? (
              <Button variant="pill" disabled>
                Plano ativo
              </Button>
            ) : (
              <Button
                variant={p.id === "pro" ? "cta" : "pill"}
                onClick={() =>
                  pagar({
                    titulo: p.nome,
                    valor: p.preco,
                    mensal: true,
                    aoPagar: async () => {
                      await definirPlano(p.id);
                      toast.success(`${p.nome} ativo`);
                    },
                  })
                }
              >
                Aderir à {p.nome}
              </Button>
            )}
          </div>
        ))}
      </div>
      <p className="text-center text-xs text-muted-foreground">Pagamento por MB WAY ou PayPal.</p>
    </div>
  );
}
