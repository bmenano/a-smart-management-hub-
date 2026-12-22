import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/auth")({
  head: () => ({ meta: [{ title: "Entrar — despaXa." }] }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [registo, setRegisto] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [aEnviar, setAEnviar] = useState(false);

  const submeter = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErro("");
    setMensagem("");
    setAEnviar(true);
    try {
      const resultado = registo
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });
      if (resultado.error) throw resultado.error;
      if (registo && !resultado.data.session) {
        setMensagem("Confirme o seu endereço de email para concluir o registo.");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["auth-user"] });
      await navigate({ to: "/" });
    } catch (error) {
      setErro(error instanceof Error ? error.message : "Não foi possível entrar. Tente novamente.");
    } finally {
      setAEnviar(false);
    }
  };

  return (
    <section className="mx-auto grid w-full max-w-md gap-6 rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-8">
      <div className="grid gap-1">
        <h1 className="font-display text-3xl">{registo ? "Criar conta" : "Entrar"}</h1>
        <p className="text-muted-foreground">
          {registo ? "Crie uma conta para guardar e publicar artigos." : "Entre na sua conta despaXa."}
        </p>
      </div>
      <form className="grid gap-4" onSubmit={submeter}>
        <div className="grid gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="password">Palavra-passe</Label>
          <Input
            id="password"
            type="password"
            autoComplete={registo ? "new-password" : "current-password"}
            minLength={6}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>
        {erro && <p role="alert" className="text-sm text-destructive">{erro}</p>}
        {mensagem && <p role="status" className="text-sm text-muted-foreground">{mensagem}</p>}
        <Button type="submit" variant="cta" size="xl" disabled={aEnviar}>
          {aEnviar ? "A processar…" : registo ? "Criar conta" : "Entrar"}
        </Button>
      </form>
      <p className="text-center text-sm text-muted-foreground">
        {registo ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
        <button
          type="button"
          className="font-semibold text-foreground underline-offset-4 hover:underline"
          onClick={() => {
            setRegisto((value) => !value);
            setErro("");
            setMensagem("");
          }}
        >
          {registo ? "Entrar" : "Criar conta"}
        </button>
      </p>
    </section>
  );
}
