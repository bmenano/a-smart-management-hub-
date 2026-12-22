import { describe, expect, it } from "vitest";

import { ITENS_INICIAIS } from "@/lib/catalog";
import { ordenar, pesquisar, podePublicar, precoComDesconto, termoProibido } from "@/lib/regras";

const titulos = (q: string) => pesquisar(ITENS_INICIAIS, q).map((i) => i.id);

describe("regras da despaXa", () => {
  it("bloqueia termos de carros, motas e imóveis", () => {
    expect(termoProibido("Vendo carro em bom estado")).toBe("carro");
    expect(termoProibido("Mota 125cc")).toBe("mota");
    expect(termoProibido("Apartamento T2 em Benfica")).toBe("apartamento");
    expect(termoProibido("Automóvel antigo")).toBe("automovel");
  });

  it("não bloqueia artigos permitidos parecidos", () => {
    expect(termoProibido("Carrinho de bebé")).toBeNull();
    expect(termoProibido("Candeeiro para casa")).toBeNull();
    expect(termoProibido("Motosserra elétrica")).toBeNull();
  });

  it("limita particulares a 8 anúncios ativos, +1 por cada extra pago", () => {
    expect(podePublicar(7, 0, "particular")).toBe(true);
    expect(podePublicar(8, 0, "particular")).toBe(false);
    expect(podePublicar(8, 1, "particular")).toBe(true);
    expect(podePublicar(9, 1, "particular")).toBe(false);
    expect(podePublicar(40, 0, "base")).toBe(true);
  });

  it("calcula o pedido de -10%", () => {
    expect(precoComDesconto(45)).toBe(40.5);
    expect(precoComDesconto(28)).toBe(25.2);
  });

  it("pesquisa com gralhas e sinónimos", () => {
    expect(titulos("bina")).toEqual(["s3"]);
    expect(titulos("bike")).toEqual(["s3"]);
    expect(titulos("candero")).toEqual(["s1"]);
    expect(titulos("loica")).toContain("s2");
    expect(titulos("frigorifico")).toEqual([]);
  });

  it("põe Top 24h no topo em qualquer ordenação", () => {
    const ids = ordenar(ITENS_INICIAIS, "preco-asc").map((i) => i.id);
    expect(ids.slice(0, 2)).toEqual(["s1", "s3"]);
    expect(ids[2]).toBe("s8");
  });
});
