import { requireSession } from "@/modules/auth/api/session";
import { PageHeading } from "@/shared/components/page-heading";
import { Alert } from "@/shared/components/ui/alert";
import { ProfileForm } from "../components/profile-form";
export default async function SettingsPage() {
  const session = await requireSession();
  return (
    <div className="grid gap-8">
      <PageHeading title="Mi perfil" description="Tu cuenta y privacidad." />
      <Alert>
        Todos tus recuerdos son privados. Tu sesión autenticada permite acceder a tu biblioteca;
        evita compartir enlaces temporales de los archivos.
      </Alert>
      {session.demo ? (
        <p className="muted">Conecta Supabase para crear una cuenta personal.</p>
      ) : (
        <ProfileForm
          name={
            typeof session.user?.user_metadata?.display_name === "string"
              ? session.user.user_metadata.display_name
              : ""
          }
          email={session.user?.email ?? ""}
        />
      )}
    </div>
  );
}
