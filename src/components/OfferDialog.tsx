import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type PointerEvent } from "react";
import { toast } from "sonner";

import { Checkout, type Pagamento } from "@/components/Checkout";
import { ItemImage } from "@/components/ItemImage";
import { ZonaPill } from "@/components/Pills";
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
import { Textarea } from "@/components/ui/textarea";
import { categoriaPorId, euros, pilhaZona, type Item } from "@/lib/catalog";
import { precoComDesconto } from "@/lib/regras";
import { useLoja } from "@/lib/store";
import { cn } from "@/lib/utils";

function fotoGrande(src: string) {
  return src.replace(/([?&])w=\d+/, "$1w=1800").replace(/([?&])h=\d+/, "$1h=1800");
}

const SWIPE_THRESHOLD = 45;

/** Modal Propor / Comprar. */
export function OfferDialog({ item, onFechar }: { item: Item | null; onFechar: () => void }) {
  const { propor, comprar, enviarMensagem, utilizador } = useLoja();
  const [outro, setOutro] = useState(false);
  const [fotoAberta, setFotoAberta] = useState(false);
  const [fotoAtiva, setFotoAtiva] = useState(0);
  const [mensagem, setMensagem] = useState("");
  const [enviandoMensagem, setEnviandoMensagem] = useState(false);
  const [valor, setValor] = useState("");
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [pagamento, setPagamento] = useState<Pagamento | null>(null);
  const dragStartX = useRef<number | null>(null);
  const dragged = useRef(false);

  useEffect(() => {
    setOutro(false);
    setValor("");
    setErro("");
    setEnviando(false);
    setMensagem("");
    setFotoAberta(false);
    setFotoAtiva(0);
  }, [item?.id]);

  const galeria = item?.fotos?.length ? item.fotos : item?.foto ? [item.foto] : [];
  const totalFotos = galeria.length;

  const fotoAnterior = () => {
    if (totalFotos <= 1) return;
    setFotoAtiva((atual) => (atual - 1 + totalFotos) % totalFotos);
  };

  const fotoSeguinte = () => {
    if (totalFotos <= 1) return;
    setFotoAtiva((atual) => (atual + 1) % totalFotos);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (totalFotos <= 1) return;
    dragStartX.current = event.clientX;
    dragged.current = false;
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (dragStartX.current === null || totalFotos <= 1) return;
    const delta = event.clientX - dragStartX.current;
    dragStartX.current = null;
    if (Math.abs(delta) >= SWIPE_THRESHOLD) {
      dragged.current = true;
      if (delta < 0) fotoSeguinte();
      else fotoAnterior();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (totalFotos <= 1) return;
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      fotoAnterior();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      fotoSeguinte();
    }
  };

  const enviarTexto = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item || !mensagem.trim() || enviandoMensagem) return;
    setEnviandoMensagem(true);
    try {
      await enviarMensagem(item.id, mensagem.trim());
      toast.success("Mensagem enviada ao anunciante");
      setMensagem("");
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível enviar a mensagem.");
    } finally {
      setEnviandoMensagem(false);
    }
  };

  const enviar = async (v: number) => {
    if (!item || enviando) return;
    setEnviando(true);
    try {
      await propor(item.id, v);
      toast.success(`Proposta de ${euros(v)} enviada ao vendedor`);
      onFechar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível enviar a proposta.");
    } finally {
      setEnviando(false);
    }
  };

  const enviarOutro = () => {
    if (!item) return;
    const v = Number(valor.replace(",", "."));
    if (!Number.isFinite(v) || v <= 0) return setErro("Indique um valor válido.");
    if (v >= item.preco) return setErro(`A proposta deve ser inferior a ${euros(item.preco)}.`);
    enviar(Math.round(v * 100) / 100);
  };

  return (
    <>
      <Dialog open={item !== null && pagamento === null} onOpenChange={(o) => !o && onFechar()}>
        <DialogContent
          className="max-h-[92dvh] max-w-lg overflow-y-auto rounded-3xl p-4 sm:p-6"
          onKeyDown={handleKeyDown}
        >
          {item && (
            <>
              <div className="grid gap-3 pt-4">
                <div
                  className="relative aspect-[4/3] max-h-[52dvh] w-full touch-pan-y overflow-hidden rounded-2xl bg-muted select-none"
                  onPointerDown={handlePointerDown}
                  onPointerUp={handlePointerUp}
                  onPointerCancel={() => {
                    dragStartX.current = null;
                  }}
                >
                  <div
                    className="flex h-full transition-transform duration-300 ease-out"
                    style={{ transform: `translateX(-${fotoAtiva * 100}%)` }}
                  >
                    {galeria.map((foto, index) => (
                      <button
                        key={`${index}-${foto}`}
                        type="button"
                        className="h-full w-full shrink-0 cursor-zoom-in"
                        aria-label={`Ampliar fotografia ${index + 1} de ${totalFotos}`}
                        onClick={() => {
                          if (dragged.current) {
                            dragged.current = false;
                            return;
                          }
                          setFotoAtiva(index);
                          setFotoAberta(true);
                        }}
                      >
                        <ItemImage
                          src={fotoGrande(foto)}
                          alt={`${item.titulo}, fotografia ${index + 1}`}
                          prioridade={index === 0}
                          className="size-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                  {totalFotos > 1 && (
                    <>
                      <button
                        type="button"
                        aria-label="Fotografia anterior"
                        onClick={fotoAnterior}
                        className="absolute top-1/2 left-2.5 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-background/85 text-foreground shadow-soft backdrop-blur-sm transition-transform hover:bg-background active:scale-95"
                      >
                        <ChevronLeft className="size-5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Fotografia seguinte"
                        onClick={fotoSeguinte}
                        className="absolute top-1/2 right-2.5 grid size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-background/85 text-foreground shadow-soft backdrop-blur-sm transition-transform hover:bg-background active:scale-95"
                      >
                        <ChevronRight className="size-5" />
                      </button>
                      <span
                        aria-live="polite"
                        className="absolute right-3 bottom-3 rounded-full bg-background/85 px-2.5 py-1 text-xs font-semibold text-foreground shadow-soft backdrop-blur-sm"
                      >
                        {fotoAtiva + 1} / {totalFotos}
                      </span>
                    </>
                  )}
                </div>

                {totalFotos > 1 && (
                  <div
                    className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5"
                    aria-label="Fotografias do anúncio"
                  >
                    {galeria.map((foto, index) => (
                      <button
                        key={`thumb-${index}-${foto}`}
                        type="button"
                        aria-label={`Ver fotografia ${index + 1}`}
                        aria-pressed={fotoAtiva === index}
                        onClick={() => setFotoAtiva(index)}
                        className={cn(
                          "size-16 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-all",
                          fotoAtiva === index
                            ? "border-foreground opacity-100 ring-2 ring-foreground/20"
                            : "border-transparent opacity-65 hover:opacity-100",
                        )}
                      >
                        <ItemImage src={foto} alt="" className="size-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <DialogHeader className="min-w-0 gap-1.5 text-left">
                <DialogTitle className="font-display text-2xl leading-snug">
                  {item.titulo}
                </DialogTitle>
                <DialogDescription>
                  {categoriaPorId(item.categoria)?.nome} · {item.sub}
                  {item.vendedorNome ? ` · ${item.vendedorNome}` : ""}
                </DialogDescription>
                <ZonaPill className="w-fit">{pilhaZona(item)}</ZonaPill>
              </DialogHeader>

              <p className="font-display text-4xl">{euros(item.preco)}</p>
              {!utilizador ? (
                <div className="grid gap-3 rounded-2xl border border-border bg-muted p-4 text-center">
                  <p className="text-sm text-muted-foreground">
                    Entre na sua conta para comprar este artigo ou enviar uma proposta.
                  </p>
                  <Button variant="cta" size="xl" asChild onClick={onFechar}>
                    <Link to="/auth">Entrar na conta</Link>
                  </Button>
                </div>
              ) : (
                <div className="grid gap-2.5">
                  <Button
                    variant="cta"
                    size="xl"
                    onClick={() =>
                      setPagamento({
                        titulo: item.titulo,
                        valor: item.preco,
                        aoPagar: () => comprar(item.id),
                      })
                    }
                  >
                    Aceitar e pagar · {euros(item.preco)}
                  </Button>
                  <Button
                    variant="pill"
                    size="xl"
                    disabled={enviando}
                    onClick={() => void enviar(precoComDesconto(item.preco))}
                  >
                    Pedir -10% · {euros(precoComDesconto(item.preco))}
                  </Button>
                  <Button
                    variant="pill"
                    size="xl"
                    aria-expanded={outro}
                    onClick={() => setOutro((o) => !o)}
                  >
                    Outro valor{" "}
                    <ChevronDown className={cn("transition-transform", outro && "rotate-180")} />
                  </Button>
                  {outro && (
                    <div className="grid gap-2 rounded-2xl border border-border bg-muted p-3">
                      <Label htmlFor="outro-valor">A sua proposta (€)</Label>
                      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                        <Input
                          id="outro-valor"
                          className="h-11 rounded-full bg-card px-4"
                          inputMode="decimal"
                          placeholder="0,00"
                          value={valor}
                          onChange={(e) => setValor(e.target.value)}
                        />
                        <Button
                          variant="pill"
                          className="h-11"
                          disabled={enviando}
                          onClick={enviarOutro}
                        >
                          Enviar proposta
                        </Button>
                      </div>
                      {erro && (
                        <p role="alert" className="text-sm font-medium text-destructive">
                          {erro}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}
              {utilizador && item.vendedorId && item.vendedorId !== utilizador.id && (
                <form
                  onSubmit={enviarTexto}
                  className="grid gap-2 rounded-2xl border border-border bg-muted p-3"
                >
                  <Label htmlFor="mensagem-anunciante">Mensagem ao anunciante</Label>
                  <Textarea
                    id="mensagem-anunciante"
                    value={mensagem}
                    onChange={(event) => setMensagem(event.target.value)}
                    placeholder="Escreva uma mensagem sobre este artigo…"
                    maxLength={2000}
                    required
                    rows={3}
                  />
                  <Button
                    type="submit"
                    variant="pill"
                    disabled={enviandoMensagem || !mensagem.trim()}
                  >
                    {enviandoMensagem ? "A enviar…" : "Enviar mensagem"}
                  </Button>
                  {erro && (
                    <p role="alert" className="text-sm font-medium text-destructive">
                      {erro}
                    </p>
                  )}
                </form>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={fotoAberta && item !== null} onOpenChange={setFotoAberta}>
        <DialogContent
          className="max-h-[96dvh] max-w-5xl border-0 bg-background p-2 sm:rounded-2xl sm:p-4"
          onKeyDown={handleKeyDown}
        >
          {item && (
            <div className="grid gap-3">
              <DialogTitle className="sr-only">
                Fotografia {fotoAtiva + 1} de {item.titulo}
              </DialogTitle>
              <div
                className="relative flex max-h-[78dvh] items-center justify-center touch-pan-y overflow-hidden rounded-xl bg-muted select-none"
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                onPointerCancel={() => {
                  dragStartX.current = null;
                }}
              >
                <div
                  className="flex w-full transition-transform duration-300 ease-out"
                  style={{ transform: `translateX(-${fotoAtiva * 100}%)` }}
                >
                  {galeria.map((foto, index) => (
                    <div
                      key={`zoom-${index}-${foto}`}
                      className="flex h-[72dvh] w-full shrink-0 items-center justify-center"
                    >
                      <ItemImage
                        src={fotoGrande(foto)}
                        alt={`${item.titulo}, fotografia ${index + 1}`}
                        className="max-h-full max-w-full rounded-xl object-contain"
                      />
                    </div>
                  ))}
                </div>
                {totalFotos > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Fotografia anterior"
                      onClick={fotoAnterior}
                      className="absolute top-1/2 left-3 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-background/85 text-foreground shadow-soft backdrop-blur-sm transition-transform hover:bg-background active:scale-95"
                    >
                      <ChevronLeft className="size-6" />
                    </button>
                    <button
                      type="button"
                      aria-label="Fotografia seguinte"
                      onClick={fotoSeguinte}
                      className="absolute top-1/2 right-3 grid size-10 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-background/85 text-foreground shadow-soft backdrop-blur-sm transition-transform hover:bg-background active:scale-95"
                    >
                      <ChevronRight className="size-6" />
                    </button>
                    <span
                      aria-live="polite"
                      className="absolute right-3 bottom-3 rounded-full bg-background/85 px-3 py-1 text-xs font-semibold text-foreground shadow-soft backdrop-blur-sm"
                    >
                      {fotoAtiva + 1} / {totalFotos}
                    </span>
                  </>
                )}
              </div>
              {totalFotos > 1 && (
                <div
                  className="no-scrollbar flex justify-center gap-2 overflow-x-auto pb-1"
                  aria-label="Miniaturas das fotografias"
                >
                  {galeria.map((foto, index) => (
                    <button
                      key={`zoom-thumb-${index}-${foto}`}
                      type="button"
                      aria-label={`Ver fotografia ${index + 1}`}
                      aria-pressed={fotoAtiva === index}
                      onClick={() => setFotoAtiva(index)}
                      className={cn(
                        "size-14 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 transition-all",
                        fotoAtiva === index
                          ? "border-foreground opacity-100 ring-2 ring-foreground/20"
                          : "border-transparent opacity-60 hover:opacity-100",
                      )}
                    >
                      <ItemImage src={foto} alt="" className="size-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Checkout
        pagamento={pagamento}
        onFechar={() => {
          setPagamento(null);
          onFechar();
        }}
      />
    </>
  );
}
