"use client";
import { useState } from "react";
import { browserClient } from "@/shared/supabase/browser";
import { APP_NAME } from "@/shared/lib/brand";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Alert } from "@/shared/components/ui/alert";
import { Tabs, TabsList, TabsTrigger } from "@/shared/components/ui/tabs";
export function AuthForm({
  initialError = false,
  destination = "/",
}: {
  initialError?: boolean;
  destination?: "/" | "/constelaciones" | "/invitaciones";
}) {
  const [mode, setMode] = useState("login"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(
      initialError ? "El enlace de acceso no es válido o expiró." : "",
    );
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget),
      email = String(fd.get("email")),
      password = String(fd.get("password"));
    setBusy(true);
    setMessage("");
    try {
      const db = browserClient();
      if (mode === "signup") {
        const { data, error } = await db.auth.signUp({
          email,
          password,
          options: {
            data: { display_name: String(fd.get("name")) },
            emailRedirectTo: window.location.origin + "/auth/callback",
          },
        });
        if (error) throw new Error(error.message);
        if (!data.session) {
          setMessage(
            "No pudimos iniciar sesión después del registro. Intenta desde Iniciar sesión.",
          );
          return;
        }
      } else {
        const { error } = await db.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message);
      }
      window.location.replace(destination);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid gap-5">
      <Tabs
        value={mode}
        onValueChange={(v) => {
          setMode(v);
          setMessage("");
        }}
      >
        <TabsList>
          <TabsTrigger value="login" disabled={busy}>
            Iniciar sesión
          </TabsTrigger>
          <TabsTrigger value="signup" disabled={busy}>
            Crear cuenta
          </TabsTrigger>
        </TabsList>
      </Tabs>
      <form className="grid gap-4" onSubmit={submit}>
        {mode === "signup" && (
          <div className="field">
            <Label htmlFor="name">Nombre</Label>
            <Input id="name" name="name" maxLength={80} autoComplete="name" required />
          </div>
        )}
        <div className="field">
          <Label htmlFor="email">Correo electrónico</Label>
          <Input id="email" type="email" name="email" autoComplete="email" required />
        </div>
        <div className="field">
          <Label htmlFor="password">Contraseña</Label>
          <Input
            id="password"
            name="password"
            type="password"
            minLength={mode === "signup" ? 8 : 1}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            required
          />
        </div>
        {message && <Alert>{message}</Alert>}
        <Button disabled={busy} type="submit">
          {busy ? "Un momento…" : mode === "signup" ? "Crear mi cuenta" : `Entrar a ${APP_NAME}`}
        </Button>
      </form>
    </div>
  );
}
