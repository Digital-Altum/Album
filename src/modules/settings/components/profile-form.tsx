"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { browserClient } from "@/shared/supabase/browser";
import { Button } from "@/shared/components/ui/button";
import { Input } from "@/shared/components/ui/input";
import { Label } from "@/shared/components/ui/label";
import { Alert } from "@/shared/components/ui/alert";
export function ProfileForm({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  return (
    <div className="grid max-w-lg gap-6">
      <form
        className="grid gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          setBusy(true);
          try {
            const { error } = await browserClient().auth.updateUser({
              data: { display_name: String(data.get("name")).trim() },
            });
            if (error) throw new Error(error.message);
            setMessage("Perfil actualizado.");
            router.refresh();
          } catch (e) {
            setMessage((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        <div className="field">
          <Label htmlFor="profile-name">Nombre visible</Label>
          <Input id="profile-name" name="name" defaultValue={name} maxLength={80} required />
        </div>
        <div className="field">
          <Label htmlFor="profile-email">Correo</Label>
          <Input id="profile-email" value={email} disabled />
        </div>
        <Button disabled={busy}>Guardar perfil</Button>
      </form>
      <Button
        variant="outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const { error } = await browserClient().auth.signOut();
            if (error) throw new Error(error.message);
            router.replace("/login");
            router.refresh();
          } catch (e) {
            setMessage((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        Cerrar sesión
      </Button>
      {message && <Alert>{message}</Alert>}
    </div>
  );
}
