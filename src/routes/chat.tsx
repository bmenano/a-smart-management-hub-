import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ExternalLink, MessageCircle, Send, Tag } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { toast } from "sonner";

import { ItemImage } from "@/components/ItemImage";
import { OfferDialog } from "@/components/OfferDialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { euros, type Item } from "@/lib/catalog";
import type { MensagemDto } from "@/lib/loja.functions";
import { useLoja } from "@/lib/store";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: "Chat — despaXa." },
      {
        name: "description",
        content:
          "Converse diretamente com compradores e vendedores sobre os artigos publicados na despaXa.",
      },
      { property: "og:title", content: "Chat — despaXa." },
      {
        property: "og:description",
        content:
          "Converse diretamente com compradores e vendedores sobre os artigos publicados na despaXa.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Chat,
});

type Conversa = {
  chave: string;
  anuncioId: string;
  anuncioTitulo: string;
  outroId: string;
  outroNome: string;
  ultima: MensagemDto;
  mensagens: MensagemDto[];
  item: Item | undefined;
};

function formatarDataCurta(iso: string) {
  const data = new Date(iso);
  const agora = new Date();
  const mesmoDia =
    data.getFullYear() === agora.getFullYear() &&
    data.getMonth() === agora.getMonth() &&
    data.getDate() === agora.getDate();

  if (mesmoDia) {
    return data.toLocaleTimeString("pt-PT", { hour: "2-digit", minute: "2-digit" });
  }
  return data.toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" });
}

function formatarDataHora(iso: string) {
  return new Date(iso).toLocaleString("pt-PT", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const PROPOSTA_REGEX = /^Proposta(?:\s+enviada)?:\s*(.+)$/i;

function extrairProposta(texto: string): string | null {
  const match = PROPOSTA_REGEX.exec(texto.trim());
  return match?.[1] ?? null;
}

function Chat() {
  const queryClient = useQueryClient();
  const { utilizador, itens, mensagens, propostas, enviarMensagem } = useLoja();
  const [selecionada, setSelecionada] = useState<string | null>(null);
  const [mostrarListaMobile, setMostrarListaMobile] = useState(true);
  const [texto, setTexto] = useState("");
  const [erro, setErro] = useState("");
  const [aEnviar, setAEnviar] = useState(false);
  const [itemAberto, setItemAberto] = useState<Item | null>(null);
  const fimRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!utilizador) return;
    const id = window.setInterval(() => {
      void queryClient.invalidateQueries({ queryKey: ["mensagens"] });
    }, 6000);
    return () => window.clearInterval(id);
  }, [queryClient, utilizador]);

  const conversas = useMemo<Conversa[]>(() => {
    if (!utilizador) return [];
    const mapa = new Map<string, Conversa>();
    const porId = new Map(itens.map((item) => [item.id, item]));
    const anunciosComProposta = new Set<string>();

    const adicionar = (m: MensagemDto) => {
      const enviei = m.remetenteId === utilizador.id;
      const outroId = enviei ? m.destinatarioId : m.remetenteId;
      const outroNome = enviei ? m.destinatarioNome : m.remetenteNome;
      const chave = `${m.anuncioId}:${outroId}`;
      const existente = mapa.get(chave);

      if (extrairProposta(m.texto)) {
        anunciosComProposta.add(m.anuncioId);
      }

      if (existente) {
        existente.mensagens.push(m);
        if (new Date(m.createdAt).getTime() >= new Date(existente.ultima.createdAt).getTime()) {
          existente.ultima = m;
          existente.anuncioTitulo = m.anuncioTitulo || existente.anuncioTitulo;
          existente.outroNome = outroNome || existente.outroNome;
        }
      } else {
        mapa.set(chave, {
          chave,
          anuncioId: m.anuncioId,
          anuncioTitulo: m.anuncioTitulo,
          outroId,
          outroNome,
          ultima: m,
          mensagens: [m],
          item: porId.get(m.anuncioId),
        });
      }
    };

    for (const m of mensagens) {
      adicionar(m);
    }

    for (const p of propostas) {
      if (anunciosComProposta.has(p.itemId)) continue;
      const item = porId.get(p.itemId);
      if (!item || !item.vendedorId || item.vendedorId === utilizador.id) continue;
      adicionar({
        id: `proposta-${p.itemId}`,
        anuncioId: p.itemId,
        anuncioTitulo: item.titulo,
        remetenteId: utilizador.id,
        remetenteNome: "Eu",
        destinatarioId: item.vendedorId,
        destinatarioNome: item.vendedorNome ?? "Vendedor",
        texto: `Proposta: ${euros(p.valor)}`,
        createdAt: new Date(0).toISOString(),
      });
    }

    const lista = [...mapa.values()];
    for (const c of lista) {
      c.mensagens.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    }
    lista.sort(
      (a, b) => new Date(b.ultima.createdAt).getTime() - new Date(a.ultima.createdAt).getTime(),
    );
    return lista;
  }, [itens, mensagens, propostas, utilizador]);

  useEffect(() => {
    if (conversas.length === 0) {
      setSelecionada(null);
      return;
    }
    const existe = selecionada !== null && conversas.some((c) => c.chave === selecionada);
    if (!existe) {
      const primeira = conversas[0];
      if (primeira) setSelecionada(primeira.chave);
    }
  }, [conversas, selecionada]);

  const ativa = conversas.find((c) => c.chave === selecionada) ?? conversas[0] ?? null;
  const totalMensagensAtiva = ativa?.mensagens.length ?? 0;

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [ativa?.chave, totalMensagensAtiva]);

  const abrirConversa = (chave: string) => {
    setSelecionada(chave);
    setMostrarListaMobile(false);
    setErro("");
  };

  const enviar = async () => {
    if (!ativa) return;
    const limpo = texto.trim();
    if (!limpo) {
      setErro("Escreva uma mensagem antes de enviar.");
      return;
    }
    setAEnviar(true);
    setErro("");
    try {
      await enviarMensagem(ativa.anuncioId, limpo, ativa.outroId);
      setTexto("");
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : "Não foi possível enviar a mensagem.";
      setErro(msg);
      toast.error(msg);
    } finally {
      setAEnviar(false);
    }
  };

  const aoSubmeter = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void enviar();
  };

  const aoPressionarTecla = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!aEnviar && texto.trim()) void enviar();
    }
  };

  if (!utilizador) {
    return (
      <div className="mx-auto grid max-w-lg justify-items-center gap-4 rounded-3xl border border-border bg-card p-8 text-center shadow-soft">
        <span className="grid size-14 place-items-center rounded-full bg-muted text-foreground">
          <MessageCircle className="size-7" />
        </span>
        <div className="grid gap-1">
          <h1 className="font-display text-3xl">Chat</h1>
          <p className="text-muted-foreground">
            Entre na sua conta para ver e responder às mensagens dos artigos à venda.
          </p>
        </div>
        <Button variant="cta" size="xl" asChild>
          <Link to="/auth">Entrar na conta</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="grid gap-1">
          <h1 className="font-display text-3xl md:text-4xl">Chat</h1>
          <p className="text-sm text-muted-foreground">
            Conversas organizadas por artigo entre compradores e vendedores.
          </p>
        </div>
      </div>

      {conversas.length === 0 ? (
        <div className="mx-auto grid w-full max-w-lg justify-items-center gap-4 rounded-3xl border border-border bg-card p-8 text-center shadow-soft">
          <span className="grid size-14 place-items-center rounded-full bg-muted text-foreground">
            <MessageCircle className="size-7" />
          </span>
          <div className="grid gap-1">
            <h2 className="font-display text-2xl">Ainda sem conversas</h2>
            <p className="text-muted-foreground">
              Abra qualquer artigo na Montra para enviar uma mensagem ao vendedor. Quando alguém lhe
              escrever, a conversa aparece aqui.
            </p>
          </div>
          <Button variant="cta" size="xl" asChild>
            <Link to="/">Explorar a Montra</Link>
          </Button>
        </div>
      ) : (
        <div className="grid min-h-[32rem] overflow-hidden rounded-3xl border border-border bg-card shadow-soft md:h-[calc(100dvh-13rem)] md:grid-cols-[20rem_minmax(0,1fr)]">
          <aside
            aria-label="Lista de conversas"
            className={cn(
              "flex min-h-0 flex-col border-border md:border-r",
              !mostrarListaMobile && "hidden md:flex",
            )}
          >
            <div className="border-b border-border px-4 py-3">
              <p className="text-sm font-semibold">
                {conversas.length} {conversas.length === 1 ? "conversa" : "conversas"}
              </p>
            </div>
            <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
              {conversas.map((conv) => {
                const selecionadaAgora = ativa?.chave === conv.chave;
                const papel = conv.item?.meu ? "Comprador" : "Vendedor";
                const titulo = conv.item?.titulo ?? (conv.anuncioTitulo || "Anúncio removido");
                return (
                  <li key={conv.chave}>
                    <button
                      type="button"
                      onClick={() => abrirConversa(conv.chave)}
                      aria-current={selecionadaAgora ? "true" : undefined}
                      className={cn(
                        "grid w-full cursor-pointer grid-cols-[3.25rem_minmax(0,1fr)] items-center gap-3 p-3 text-left transition-colors hover:bg-muted/60",
                        selecionadaAgora && "bg-muted",
                      )}
                    >
                      {conv.item?.foto ? (
                        <ItemImage
                          src={conv.item.foto}
                          alt={titulo}
                          className="aspect-square w-full rounded-2xl object-cover"
                        />
                      ) : (
                        <span className="grid aspect-square w-full place-items-center rounded-2xl bg-muted text-muted-foreground">
                          <MessageCircle className="size-5" />
                        </span>
                      )}
                      <div className="grid min-w-0 gap-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold">{titulo}</span>
                          {new Date(conv.ultima.createdAt).getTime() > 0 && (
                            <time
                              dateTime={conv.ultima.createdAt}
                              className="shrink-0 text-xs text-muted-foreground"
                            >
                              {formatarDataCurta(conv.ultima.createdAt)}
                            </time>
                          )}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {conv.outroNome} · {papel}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {!extrairProposta(conv.ultima.texto) &&
                          conv.ultima.remetenteId === utilizador.id
                            ? "Eu: "
                            : ""}
                          {conv.ultima.texto}
                        </p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <section
            aria-label="Mensagens da conversa"
            className={cn(
              "flex min-h-[28rem] min-w-0 flex-col md:min-h-0",
              mostrarListaMobile && "hidden md:flex",
            )}
          >
            {ativa && (
              <>
                <header className="flex items-center gap-3 border-b border-border px-4 py-3">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="shrink-0 md:hidden"
                    aria-label="Voltar às conversas"
                    onClick={() => setMostrarListaMobile(true)}
                  >
                    <ArrowLeft className="size-5" />
                  </Button>
                  {ativa.item?.foto ? (
                    <ItemImage
                      src={ativa.item.foto}
                      alt={ativa.item.titulo}
                      className="size-11 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
                      <MessageCircle className="size-5" />
                    </span>
                  )}
                  <div className="grid min-w-0 flex-1 gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate font-semibold">
                        {ativa.item?.titulo ?? (ativa.anuncioTitulo || "Anúncio removido")}
                      </h2>
                      {ativa.item?.vendido && (
                        <span className="rounded-full bg-foreground px-2 py-0.5 text-[11px] font-bold text-background">
                          Vendido
                        </span>
                      )}
                      {!ativa.item && (
                        <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
                          Anúncio removido
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {ativa.outroNome} · {ativa.item?.meu ? "Comprador" : "Vendedor"}
                      {ativa.item ? ` · ${euros(ativa.item.preco)}` : ""}
                    </p>
                  </div>
                  {ativa.item && (
                    <Button
                      type="button"
                      variant="pill"
                      size="sm"
                      className="shrink-0"
                      onClick={() => {
                        if (ativa.item) setItemAberto(ativa.item);
                      }}
                    >
                      <ExternalLink className="size-3.5" />
                      <span className="hidden sm:inline">Ver anúncio</span>
                    </Button>
                  )}
                </header>

                <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
                  {ativa.mensagens.map((m) => {
                    const minha = m.remetenteId === utilizador.id;
                    const valorProposta = extrairProposta(m.texto);
                    const temDataReal = new Date(m.createdAt).getTime() > 0;
                    return (
                      <div
                        key={m.id}
                        className={cn(
                          "flex max-w-[85%] flex-col gap-1 sm:max-w-[72%]",
                          minha ? "items-end self-end" : "items-start self-start",
                        )}
                      >
                        {valorProposta ? (
                          <div
                            className={cn(
                              "flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm",
                              minha
                                ? "rounded-br-sm border-cta-from/40 bg-cta-from/10 text-foreground"
                                : "rounded-bl-sm border-sun/50 bg-sun/15 text-foreground",
                            )}
                          >
                            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-background text-cta-to shadow-xs">
                              <Tag className="size-4" />
                            </span>
                            <div className="grid gap-0.5">
                              <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                                {minha ? "Proposta enviada" : "Proposta recebida"}
                              </span>
                              <span className="font-display text-lg leading-tight">
                                {valorProposta}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div
                            className={cn(
                              "rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words",
                              minha
                                ? "rounded-br-sm bg-foreground text-background"
                                : "rounded-bl-sm bg-muted text-foreground",
                            )}
                          >
                            {m.texto}
                          </div>
                        )}
                        {temDataReal && (
                          <time
                            dateTime={m.createdAt}
                            className="px-1 text-[11px] text-muted-foreground"
                          >
                            {formatarDataHora(m.createdAt)}
                          </time>
                        )}
                      </div>
                    );
                  })}
                  <div ref={fimRef} />
                </div>

                <form
                  onSubmit={aoSubmeter}
                  className="grid gap-2 border-t border-border p-3 sm:p-4"
                >
                  {erro && (
                    <p role="alert" className="text-xs font-medium text-destructive">
                      {erro}
                    </p>
                  )}
                  <div className="flex items-end gap-2">
                    <Textarea
                      value={texto}
                      onChange={(event) => {
                        setTexto(event.target.value);
                        if (erro) setErro("");
                      }}
                      onKeyDown={aoPressionarTecla}
                      placeholder={
                        ativa.item ? "Escreva uma mensagem..." : "Este anúncio já não existe."
                      }
                      aria-label="Escrever mensagem"
                      rows={1}
                      maxLength={1000}
                      disabled={aEnviar || !ativa.item}
                      className="max-h-32 min-h-11 resize-none rounded-2xl py-2.5"
                    />
                    <Button
                      type="submit"
                      variant="cta"
                      size="icon"
                      aria-label="Enviar mensagem"
                      disabled={aEnviar || !ativa.item || !texto.trim()}
                      className="size-11 shrink-0 rounded-full"
                    >
                      <Send className="size-4" />
                    </Button>
                  </div>
                </form>
              </>
            )}
          </section>
        </div>
      )}

      <OfferDialog item={itemAberto} onFechar={() => setItemAberto(null)} />
    </div>
  );
}
