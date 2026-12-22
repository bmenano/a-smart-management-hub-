import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";

import { ItemImage } from "@/components/ItemImage";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORIAS, type Item } from "@/lib/catalog";
import { supabase } from "@/integrations/supabase/client";
import { useLoja } from "@/lib/store";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function EditAnuncioDialog({
  item,
  onClose,
}: {
  item: Item | null;
  onClose: () => void;
}) {
  const { editarAnuncio, utilizador } = useLoja();
  const [titulo, setTitulo] = useState("");
  const [categoria, setCategoria] = useState("");
  const [sub, setSub] = useState("");
  const [preco, setPreco] = useState("");
  const [zona, setZona] = useState("");
  const [local, setLocal] = useState("");
  const [fotosMantidas, setFotosMantidas] = useState<number[]>([]);
  const [fotosNovas, setFotosNovas] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const [aGuardar, setAGuardar] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const fotosOriginais = item?.fotos?.length ? item.fotos : item?.foto ? [item.foto] : [];
  const categoriaAtual = CATEGORIAS.find((c) => c.id === categoria);

  useEffect(() => {
    if (!item) return;
    setTitulo(item.titulo);
    setCategoria(item.categoria);
    setSub(item.sub);
    setPreco(String(item.preco));
    setZona(item.zona);
    setLocal(item.local);
    setFotosMantidas((item.fotos?.length ? item.fotos : item.foto ? [item.foto] : []).map((_, i) => i));
    setFotosNovas([]);
    setErro("");
  }, [item]);

  const adicionarFotos = async (ficheiros: FileList | null) => {
    if (!ficheiros?.length) return;
    const restantes = 7 - fotosMantidas.length - fotosNovas.length;
    if (restantes <= 0) return setErro("Cada anúncio pode ter no máximo 7 fotografias.");
    const escolhidos = Array.from(ficheiros).slice(0, restantes);
    if (escolhidos.some((f) => !f.type.startsWith("image/"))) {
      return setErro("Escolha apenas ficheiros de imagem.");
    }
    const lidas = await Promise.all(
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
    setFotosNovas((atuais) => [...atuais, ...lidas].slice(0, 7 - fotosMantidas.length));
    setErro("");
  };

  const guardar = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!item || !utilizador || aGuardar) return;
    const valor = Number(preco.replace(",", "."));
    if (titulo.trim().length < 3) return setErro("O título deve ter pelo menos 3 caracteres.");
    if (!Number.isFinite(valor) || valor <= 0) return setErro("Indique um preço válido.");
    if (!categoria || !sub) return setErro("Escolha a categoria e a subcategoria.");
    if (!zona.trim() || !local.trim()) return setErro("Preencha a zona e a localização.");
    if (fotosMantidas.length + fotosNovas.length > 7) {
      return setErro("Cada anúncio pode ter no máximo 7 fotografias.");
    }

    setAGuardar(true);
    setErro("");
    try {
      const caminhosNovos = UUID_PATTERN.test(item.id)
        ? await Promise.all(
            fotosNovas.map(async (dataUrl) => {
              const blob = await fetch(dataUrl).then((response) => response.blob());
              const caminho = `${utilizador.id}/${crypto.randomUUID()}`;
              const { error } = await supabase.storage
                .from("anuncios")
                .upload(caminho, blob, { contentType: blob.type, upsert: false });
              if (error) throw new Error("Não foi possível carregar uma das fotografias.");
              return `storage:anuncios/${caminho}`;
            }),
          )
        : fotosNovas;
      await editarAnuncio(item.id, {
        titulo: titulo.trim(),
        categoria,
        sub,
        preco: Math.round(valor * 100) / 100,
        zona: zona.trim(),
        local: local.trim(),
        fotosMantidas,
        fotosNovas: caminhosNovos,
      });
      toast.success("Anúncio atualizado");
      onClose();
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível atualizar o anúncio.");
    } finally {
      setAGuardar(false);
    }
  };

  return (
    <Dialog open={item !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto rounded-3xl">
        {item && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">Editar anúncio</DialogTitle>
            </DialogHeader>
            <form onSubmit={guardar} className="grid gap-4">
              <div className="grid gap-2">
                <Label htmlFor="editar-titulo">Título</Label>
                <Input id="editar-titulo" value={titulo} maxLength={120} onChange={(e) => setTitulo(e.target.value)} required />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label>Categoria</Label>
                  <Select value={categoria} onValueChange={(value) => { setCategoria(value); setSub(""); }}>
                    <SelectTrigger><SelectValue placeholder="Escolher categoria" /></SelectTrigger>
                    <SelectContent>
                      {CATEGORIAS.map((entry) => <SelectItem key={entry.id} value={entry.id}>{entry.nome}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label>Subcategoria</Label>
                  <Select value={sub} onValueChange={setSub} disabled={!categoriaAtual}>
                    <SelectTrigger><SelectValue placeholder="Escolher subcategoria" /></SelectTrigger>
                    <SelectContent>
                      {categoriaAtual?.subs.map((entry) => <SelectItem key={entry} value={entry}>{entry}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2">
                  <Label htmlFor="editar-preco">Preço (€)</Label>
                  <Input id="editar-preco" inputMode="decimal" value={preco} onChange={(e) => setPreco(e.target.value)} required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="editar-zona">Zona</Label>
                  <Input id="editar-zona" value={zona} onChange={(e) => setZona(e.target.value)} required />
                </div>
              </div>
              <div className="grid gap-2">
                <Label htmlFor="editar-local">Localização completa</Label>
                <Input id="editar-local" value={local} onChange={(e) => setLocal(e.target.value)} required />
              </div>
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label>Fotografias ({fotosMantidas.length + fotosNovas.length}/7)</Label>
                  <Button type="button" variant="pill" size="sm" disabled={fotosMantidas.length + fotosNovas.length >= 7} onClick={() => inputRef.current?.click()}>
                    Adicionar fotografias
                  </Button>
                </div>
                <input
                  ref={inputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  aria-label="Adicionar fotografias"
                  onChange={(e) => { void adicionarFotos(e.target.files); e.currentTarget.value = ""; }}
                />
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {fotosMantidas.map((index) => (
                    <div key={`old-${index}`} className="relative aspect-square overflow-hidden rounded-xl">
                      <ItemImage src={fotosOriginais[index] ?? ""} alt={`Fotografia ${index + 1}`} className="size-full object-cover" />
                      <button type="button" aria-label={`Remover fotografia ${index + 1}`} onClick={() => setFotosMantidas((current) => current.filter((value) => value !== index))} className="absolute top-1 right-1 grid size-8 cursor-pointer place-items-center rounded-full bg-background/90 shadow"><Trash2 className="size-4" /></button>
                    </div>
                  ))}
                  {fotosNovas.map((src, index) => (
                    <div key={`new-${index}`} className="relative aspect-square overflow-hidden rounded-xl">
                      <ItemImage src={src} alt={`Nova fotografia ${index + 1}`} className="size-full object-cover" />
                      <button type="button" aria-label={`Remover nova fotografia ${index + 1}`} onClick={() => setFotosNovas((current) => current.filter((_, i) => i !== index))} className="absolute top-1 right-1 grid size-8 cursor-pointer place-items-center rounded-full bg-background/90 shadow"><Trash2 className="size-4" /></button>
                    </div>
                  ))}
                </div>
              </div>
              {erro && <p role="alert" className="text-sm font-medium text-destructive">{erro}</p>}
              <Button type="submit" variant="cta" size="xl" disabled={aGuardar}>
                {aGuardar ? "A guardar…" : "Guardar alterações"}
              </Button>
            </form>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
