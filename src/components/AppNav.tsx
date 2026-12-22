import { Link } from "@tanstack/react-router";
import { LayoutGrid, MessageCircle, Moon, PlusCircle, Radar, Sun, User } from "lucide-react";

import { Logo } from "@/components/Logo";
import { useLoja } from "@/lib/store";

const LINKS = [
  { to: "/", nome: "Montra", Icone: LayoutGrid },
  { to: "/radar", nome: "Radar", Icone: Radar },
  { to: "/publicar", nome: "Publicar", Icone: PlusCircle },
  { to: "/chat", nome: "Chat", Icone: MessageCircle },
  { to: "/perfil", nome: "Perfil", Icone: User },
] as const;

export function AppNav() {
  const { escuro, alternarEscuro, utilizador, perfil } = useLoja();
  const inicial = (perfil?.nome || utilizador?.email || "U").trim().charAt(0).toUpperCase();
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 md:grid-cols-[1fr_auto_1fr]">
          <Link to="/" aria-label="despaXa — Montra">
            <Logo />
          </Link>
          <nav
            aria-label="Principal"
            className="hidden items-center gap-1 rounded-full border border-border bg-card p-1 shadow-soft md:flex"
          >
            {LINKS.map(({ to, nome }) => (
              <Link
                key={to}
                to={to}
                activeOptions={{ exact: true, includeSearch: false }}
                className="rounded-full px-5 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground data-[status=active]:bg-foreground data-[status=active]:text-background"
              >
                {nome}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-2 justify-self-end">
            {utilizador ? (
              <Link
                to="/perfil"
                className="flex items-center gap-2 rounded-full border border-border bg-card py-1 pr-3 pl-1 text-sm font-semibold transition-colors hover:border-foreground/40"
              >
                {perfil?.avatarUrl ? (
                  <img
                    src={perfil.avatarUrl}
                    alt={perfil.nome}
                    className="size-7 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid size-7 place-items-center rounded-full bg-foreground text-xs font-bold text-background">
                    {inicial}
                  </span>
                )}
                <span className="max-w-28 truncate">{perfil?.nome ?? "Conta"}</span>
              </Link>
            ) : (
              <Link
                to="/auth"
                className="rounded-full border border-foreground/25 bg-card px-4 py-2 text-sm font-semibold transition-colors hover:border-foreground"
              >
                Entrar
              </Link>
            )}
            <button
              type="button"
              onClick={alternarEscuro}
              aria-label={escuro ? "Mudar para modo claro" : "Mudar para modo escuro"}
              className="grid size-10 cursor-pointer place-items-center rounded-full border border-border bg-card transition-transform active:scale-90"
            >
              {escuro ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </button>
          </div>
        </div>
      </header>
      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <div className="grid grid-cols-5">
          {LINKS.map(({ to, nome, Icone }) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: true, includeSearch: false }}
              className="grid justify-items-center gap-1 py-2.5 text-xs font-semibold text-muted-foreground data-[status=active]:text-foreground data-[status=active]:[&_svg]:text-cta-to"
            >
              <Icone className="size-5" />
              {nome}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
