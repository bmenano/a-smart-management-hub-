import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Checkout, type Pagamento } from "@/components/Checkout";
import { ItemImage } from "@/components/ItemImage";
import { Planos } from "@/components/Planos";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORIAS, categoriaPorId } from "@/lib/catalog";
import { supabase } from "@/integrations/supabase/client";
import { LIMITE_PARTICULAR, termoProibido } from "@/lib/regras";
import { useLoja } from "@/lib/store";

export const Route = createFileRoute("/publicar")({
  head: () => ({
    meta: [
      { title: "Publicar artigo — despaXa." },
      {
        name: "description",
        content:
          "Tire uma fotografia, indique o preço e a zona, e publique o seu artigo em menos de um minuto.",
      },
      { property: "og:title", content: "Publicar artigo — despaXa." },
      {
        property: "og:description",
        content:
          "Tire uma fotografia, indique o preço e a zona, e publique o seu artigo em menos de um minuto.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Publicar,
});

type Localidades = Record<string, Record<string, string[]>>;
const campo = "h-12 w-full rounded-full bg-card px-5";

function Publicar() {
  const { publicar, ativos, extras, plano, utilizador } = useLoja();
  const navigate = useNavigate();
  const [fotos, setFotos] = useState<string[]>([]);
  const [titulo, setTitulo] = useState("");
  const [cat, setCat] = useState("");
  const [sub, setSub] = useState("");
  const [preco, setPreco] = useState("");
  const [distrito, setDistrito] = useState("");
  const [concelho, setConcelho] = useState("");
  const [freguesia, setFreguesia] = useState("");
  const [erro, setErro] = useState("");
  const [limite, setLimite] = useState(false);
  const [pagamento, setPagamento] = useState<Pagamento | null>(null);
  const [locais, setLocais] = useState<Localidades | null>(null);
  const [camara, setCamara] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const fluxo = useRef<MediaStream | null>(null);
  const inputFicheiro = useRef<HTMLInputElement>(null);
  const inputCaptura = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vivo = true;
    fetch("/localidades.json")
      .then((r) => r.json() as Promise<Localidades>)
      .then((d) => vivo && setLocais(d))
      .catch(
        () =>
          vivo && setErro("Não foi possível carregar a lista de localidades. Recarregue a página."),
      );
    return () => {
      vivo = false;
      fluxo.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const pararCamara = () => {
    fluxo.current?.getTracks().forEach((t) => t.stop());
    fluxo.current = null;
    setCamara(false);
  };

  const ligarCamara = async () => {
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("sem câmara ao vivo");
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      fluxo.current = s;
      setCamara(true);
      requestAnimationFrame(() => {
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      });
    } catch {
      // Sem acesso à câmara ao vivo: recorre à captura nativa do dispositivo.
      inputCaptura.current?.click();
    }
  };

  const tirarFoto = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const lado = Math.min(v.videoWidth, v.videoHeight);
    const c = document.createElement("canvas");
    c.width = c.height = Math.min(lado, 1080);
    c.getContext("2d")?.drawImage(
      v,
      (v.videoWidth - lado) / 2,
      (v.videoHeight - lado) / 2,
      lado,
      lado,
      0,
      0,
      c.width,
      c.height,
    );
    if (fotos.length >= 7) {
      setErro("Cada anúncio pode ter no máximo 7 fotografias.");
      pararCamara();
      return;
    }
    setFotos((atuais) => [...atuais, c.toDataURL("image/jpeg", 0.85)]);
    pararCamara();
  };

  const lerFicheiros = async (ficheiros: FileList | null) => {
    if (!ficheiros?.length) return;
    const restantes = 7 - fotos.length;
    if (restantes <= 0) return setErro("Cada anúncio pode ter no máximo 7 fotografias.");
    const escolhidos = Array.from(ficheiros).slice(0, restantes);
    if (escolhidos.some((f) => !f.type.startsWith("image/"))) {
      return setErro("Escolha apenas ficheiros de imagem.");
    }
    if (ficheiros.length > restantes) setErro("Só foram adicionadas fotografias até ao limite de 7.");
    const resultados = await Promise.all(
      escolhidos.map(
        (ficheiro) =>
          new Promise<string>((resolve, reject) => {
            const leitor = new FileReader();
            leitor.onload = () =>
              typeof leitor.result === "string" ? resolve(leitor.result) : reject();
            leitor.onerror = () => reject(new Error("Não foi possível ler uma fotografia."));
            leitor.readAsDataURL(ficheiro);
          }),
      ),
    );
    setFotos((atuais) => [...atuais, ...resultados].slice(0, 7));
  };

  const categoria = categoriaPorId(cat);
  const concelhos =
    locais && distrito
      ? Object.keys(locais[distrito] ?? {}).sort((a, b) => a.localeCompare(b, "pt"))
      : [];
  const freguesias = locais && distrito && concelho ? (locais[distrito]?.[concelho] ?? []) : [];
  const proibido = termoProibido(titulo);
  const maximo = LIMITE_PARTICULAR + extras;

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const valor = Number(preco.replace(",", "."));
    if (titulo.trim().length < 3) return setErro("Indique um título com pelo menos 3 letras.");
    if (proibido)
      return setErro(
        `Não é possível anunciar carros, motas ou imóveis na despaXa (termo: «${proibido}»).`,
      );
    if (!categoria || !sub) return setErro("Escolha a categoria e a subcategoria.");
    if (!Number.isFinite(valor) || valor <= 0) return setErro("Indique um preço válido em euros.");
    if (!distrito || !concelho || !freguesia)
      return setErro("Escolha o distrito, o concelho e a freguesia.");
    if (fotos.length > 7) return setErro("Cada anúncio pode ter no máximo 7 fotografias.");
    if (!utilizador) return setErro("Entre na sua conta para publicar um anúncio.");
    try {
      const caminhos = await Promise.all(
        fotos.map(async (dataUrl) => {
          const blob = await fetch(dataUrl).then((response) => response.blob());
          const caminho = `${utilizador?.id}/${crypto.randomUUID()}`;
          const { error } = await supabase.storage
            .from("anuncios")
            .upload(caminho, blob, { contentType: blob.type, upsert: false });
          if (error) throw new Error("Não foi possível carregar uma das fotografias.");
          return `storage:anuncios/${caminho}`;
        }),
      );
      const r = await publicar({
        titulo: titulo.trim(),
        categoria: categoria.id,
        sub,
        preco: Math.round(valor * 100) / 100,
        zona: freguesia,
        local: `${freguesia}, ${concelho}, ${distrito}`,
        foto: caminhos[0] ?? "",
        fotos: caminhos,
      });
      if (r.ok) {
        toast.success("Anúncio publicado na Montra");
        void navigate({ to: "/" });
      } else if (r.motivo === "limite") {
        setErro("");
        setLimite(true);
      } else {
        setErro(`Não é possível anunciar carros, motas ou imóveis na despaXa (termo: «${r.termo}»).`);
      }
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível publicar o anúncio.");
    }
  };

  return (
    <>
      <form onSubmit={enviar} className="mx-auto grid max-w-2xl gap-6" noValidate>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <div className="grid gap-1">
            <h1 className="font-display text-3xl md:text-4xl">Publicar artigo</h1>
            <p className="text-muted-foreground">Fotografia, preço e zona — e está na Montra.</p>
          </div>
          <span className="rounded-full border border-border bg-card px-3 py-1.5 text-sm font-semibold whitespace-nowrap">
            {plano === "particular"
              ? `${ativos}/${maximo} anúncios ativos`
              : `${ativos} anúncios ativos`}
          </span>
        </div>

        <section
          className="grid gap-3 rounded-3xl border border-border bg-card p-4 shadow-soft"
          aria-labelledby="t-foto"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 id="t-foto" className="font-display text-lg">Fotografias do produto</h2>
            <span className="text-sm text-muted-foreground">{fotos.length}/7</span>
          </div>
          {camara ? (
            <div className="mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-2xl bg-muted">
              <video
                ref={video}
                playsInline
                muted
                className="size-full object-cover"
                aria-label="Pré-visualização da câmara"
              />
            </div>
          ) : fotos.length ? (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {fotos.map((src, index) => (
                <div key={`${index}-${src.slice(-20)}`} className="relative aspect-square overflow-hidden rounded-2xl bg-muted">
                  <ItemImage src={src} alt={`Fotografia ${index + 1} do produto`} className="size-full object-cover" />
                  <button
                    type="button"
                    aria-label={`Remover fotografia ${index + 1}`}
                    onClick={() => setFotos((atuais) => atuais.filter((_, i) => i !== index))}
                    className="absolute top-1 right-1 grid size-8 cursor-pointer place-items-center rounded-full bg-background/90 text-foreground shadow"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid aspect-[2/1] place-content-center justify-items-center gap-2 rounded-2xl border border-dashed border-border bg-muted p-6 text-center text-muted-foreground">
              <ImagePlus className="size-8" />
              <p className="text-sm">Adicione até 7 fotografias do artigo.</p>
            </div>
          )}
          <input
            ref={inputFicheiro}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            aria-label="Carregar fotografias"
            onChange={(e) => {
              void lerFicheiros(e.target.files);
              e.currentTarget.value = "";
            }}
          />
          <input
            ref={inputCaptura}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            aria-label="Tirar fotografia"
            onChange={(e) => {
              void lerFicheiros(e.target.files);
              e.currentTarget.value = "";
            }}
          />
          <div className="flex flex-wrap justify-center gap-2">
            {camara ? (
              <>
                <Button type="button" variant="cta" onClick={tirarFoto}>
                  <Camera /> Tirar fotografia
                </Button>
                <Button type="button" variant="pill" onClick={pararCamara}>
                  Desligar câmara
                </Button>
              </>
            ) : (
              <>
                <Button type="button" variant="pill" disabled={fotos.length >= 7} onClick={() => inputFicheiro.current?.click()}>
                  <ImagePlus /> Carregar fotografias
                </Button>
                <Button type="button" variant="pill" disabled={fotos.length >= 7} onClick={ligarCamara}>
                  <Camera /> Ligar câmara
                </Button>
              </>
            )}
          </div>
        </section>

        <section className="grid gap-4 rounded-3xl border border-border bg-card p-4 shadow-soft">
          <div className="grid gap-2">
            <Label htmlFor="titulo">Título</Label>
            <Input
              id="titulo"
              className={campo}
              placeholder="Ex.: Candeeiro de pé anos 70"
              maxLength={80}
              value={titulo}
              onChange={(e) => {
                setTitulo(e.target.value);
                setErro("");
              }}
              aria-invalid={proibido !== null}
            />
            {proibido && (
              <p role="alert" className="text-sm font-medium text-destructive">
                Não é possível anunciar carros, motas ou imóveis na despaXa (termo: «{proibido}»).
              </p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="categoria">Categoria</Label>
              <Select
                value={cat}
                onValueChange={(v) => {
                  setCat(v);
                  setSub("");
                }}
              >
                <SelectTrigger id="categoria" className={campo}>
                  <SelectValue placeholder="Escolher categoria" />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIAS.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="subcategoria">Subcategoria</Label>
              <Select value={sub} onValueChange={setSub} disabled={!categoria}>
                <SelectTrigger id="subcategoria" className={campo}>
                  <SelectValue
                    placeholder={
                      categoria ? "Escolher subcategoria" : "Escolha primeiro a categoria"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  {(categoria?.subs ?? []).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-2 sm:max-w-56">
            <Label htmlFor="preco">Preço (€)</Label>
            <Input
              id="preco"
              className={`${campo} font-display text-lg`}
              inputMode="decimal"
              placeholder="0,00"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
            />
          </div>
        </section>

        <section
          className="grid gap-4 rounded-3xl border border-border bg-card p-4 shadow-soft"
          aria-labelledby="t-zona"
        >
          <h2 id="t-zona" className="font-display text-lg">
            Zona
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor="distrito">Distrito</Label>
              <Select
                value={distrito}
                disabled={!locais}
                onValueChange={(v) => {
                  setDistrito(v);
                  setConcelho("");
                  setFreguesia("");
                }}
              >
                <SelectTrigger id="distrito" className={campo}>
                  <SelectValue placeholder={locais ? "Distrito" : "A carregar…"} />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(locais ?? {})
                    .sort((a, b) => a.localeCompare(b, "pt"))
                    .map((d) => (
                      <SelectItem key={d} value={d}>
                        {d}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="concelho">Concelho</Label>
              <Select
                value={concelho}
                disabled={!distrito}
                onValueChange={(v) => {
                  setConcelho(v);
                  setFreguesia("");
                }}
              >
                <SelectTrigger id="concelho" className={campo}>
                  <SelectValue placeholder="Concelho" />
                </SelectTrigger>
                <SelectContent>
                  {concelhos.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="freguesia">Freguesia</Label>
              <Select value={freguesia} disabled={!concelho} onValueChange={setFreguesia}>
                <SelectTrigger id="freguesia" className={`${campo} [&>span]:truncate`}>
                  <SelectValue placeholder="Freguesia" />
                </SelectTrigger>
                <SelectContent className="max-w-[calc(100vw-2rem)]">
                  {freguesias.map((f) => (
                    <SelectItem key={f} value={f}>
                      {f}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </section>

        {erro && (
          <p
            role="alert"
            className="rounded-2xl border border-destructive/40 bg-card px-4 py-3 text-sm font-medium text-destructive"
          >
            {erro}
          </p>
        )}

        <Button type="submit" variant="cta" size="xl">
          Enviar e publicar
        </Button>
      </form>

      <Dialog open={limite && pagamento === null} onOpenChange={setLimite}>
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto rounded-3xl">
          <DialogHeader>
            <DialogTitle className="font-display text-xl">
              Atingiu o limite de {maximo} anúncios ativos
            </DialogTitle>
            <DialogDescription>
              Os particulares têm 8 anúncios ativos gratuitos. Para publicar este artigo, acrescente
              um espaço ou passe a loja.
            </DialogDescription>
          </DialogHeader>
          <Planos pagar={setPagamento} />
        </DialogContent>
      </Dialog>
      <Checkout
        pagamento={pagamento}
        onFechar={() => {
          setPagamento(null);
          setLimite(false);
        }}
      />
    </>
  );
}
