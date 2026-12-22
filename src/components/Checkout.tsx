import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { euros } from "@/lib/catalog";
import { cn } from "@/lib/utils";

export type Pagamento = {
  titulo: string;
  valor: number;
  mensal?: boolean;
  aoPagar: () => void | Promise<void>;
};

/** Checkout MB WAY / PayPal em modo de demonstração: nenhum valor é cobrado. */
export function Checkout({
  pagamento,
  onFechar,
}: {
  pagamento: Pagamento | null;
  onFechar: () => void;
}) {
  const [metodo, setMetodo] = useState<"mbway" | "paypal">("mbway");
  const [contacto, setContacto] = useState("");
  const [erro, setErro] = useState("");
  const [pago, setPago] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (pagamento) {
      setContacto("");
      setErro("");
      setPago(false);
      setEnviando(false);
    }
  }, [pagamento]);

  const pagar = async () => {
    if (!pagamento || enviando) return;
    const v = contacto.trim();
    if (metodo === "mbway" && !/^9\d{8}$/.test(v.replace(/\s/g, "")))
      return setErro("Indique um número de telemóvel válido (9 dígitos).");
    if (metodo === "paypal" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v))
      return setErro("Indique o email da sua conta PayPal.");
    setErro("");
    setEnviando(true);
    try {
      await pagamento.aoPagar();
      setPago(true);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível concluir o pagamento.");
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={pagamento !== null} onOpenChange={(o) => !o && onFechar()}>
      <DialogContent className="max-w-md rounded-3xl">
        {pagamento && !pago && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl">Checkout</DialogTitle>
              <DialogDescription>{pagamento.titulo}</DialogDescription>
            </DialogHeader>
            <p className="font-display text-4xl">
              {euros(pagamento.valor)}
              {pagamento.mensal && <span className="text-base text-muted-foreground">/mês</span>}
            </p>
            <div
              className="grid grid-cols-2 gap-2"
              role="radiogroup"
              aria-label="Método de pagamento"
            >
              {(["mbway", "paypal"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={metodo === m}
                  onClick={() => {
                    setMetodo(m);
                    setContacto("");
                    setErro("");
                  }}
                  className={cn(
                    "cursor-pointer rounded-full border px-4 py-3 text-sm font-bold transition-transform active:scale-95",
                    metodo === m
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-card text-foreground",
                  )}
                >
                  {m === "mbway" ? "MB WAY" : "PayPal"}
                </button>
              ))}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="contacto-pagamento">
                {metodo === "mbway" ? "Telemóvel MB WAY" : "Email PayPal"}
              </Label>
              <Input
                id="contacto-pagamento"
                className="h-11 rounded-full px-4"
                inputMode={metodo === "mbway" ? "tel" : "email"}
                placeholder={metodo === "mbway" ? "912 345 678" : "nome@email.pt"}
                value={contacto}
                onChange={(e) => setContacto(e.target.value)}
              />
              {erro && (
                <p role="alert" className="text-sm font-medium text-destructive">
                  {erro}
                </p>
              )}
            </div>
            <Button variant="cta" size="xl" onClick={pagar} disabled={enviando}>
              {enviando ? "A confirmar…" : `Pagar ${euros(pagamento.valor)}`}
            </Button>
            <p className="text-center text-xs text-muted-foreground">
              Modo de demonstração — nenhum valor é cobrado.
            </p>
          </>
        )}
        {pagamento && pago && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl">Pagamento confirmado</DialogTitle>
              <DialogDescription>
                {pagamento.titulo} · {euros(pagamento.valor)} por{" "}
                {metodo === "mbway" ? "MB WAY" : "PayPal"}.
              </DialogDescription>
            </DialogHeader>
            <Button variant="pill" size="xl" onClick={onFechar}>
              Fechar
            </Button>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
