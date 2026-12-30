import Image from "next/image";
import { redirect } from "next/navigation";
import { APP_NAME } from "@/shared/lib/brand";
import accessPhoto from "../../../../assets/auth/recuerdo-acceso.png";
import { getSession } from "../api/session";
import { AuthForm } from "../components/auth-form";
import { signInDestination } from "@/modules/constellations/lib/cookies";
export default async function LoginPage({ error = false }: { error?: boolean }) {
  const [session, destination] = await Promise.all([getSession(), signInDestination()]);
  if (session.demo) redirect("/");
  if (session.user) redirect(destination);
  return (
    <main className="flex min-h-dvh flex-col lg:grid lg:grid-cols-2">
      <div className="bg-secondary sm:p-6 lg:order-last lg:grid lg:place-items-center lg:p-8 xl:p-12">
        <div className="relative mx-auto aspect-[1285/739] w-full max-w-xl overflow-hidden sm:rounded-xl lg:max-w-3xl">
          <div className="absolute top-1/2 left-1/2 aspect-[739/1285] w-[57.51%] -translate-x-1/2 -translate-y-1/2 -rotate-90 scale-[1.03]">
            <Image
              src={accessPhoto}
              alt="Dos personas sonríen juntas con un filtro divertido."
              fill
              priority
              sizes="(max-width: 639px) 58vw, (max-width: 1023px) 332px, (max-width: 1727px) 29vw, 442px"
              className="object-cover"
            />
          </div>
        </div>
      </div>
      <div className="flex flex-1 items-center justify-center px-5 py-8 sm:px-8 lg:py-12">
        <div className="w-full max-w-sm">
          <p className="mb-5 font-display text-4xl md:mb-10">{APP_NAME}</p>
          <h1 className="page-title">Tu lugar para recordar.</h1>
          <p className="mb-8 mt-3 muted">
            Constelaciones privadas para guardar los momentos importantes.
          </p>
          {destination === "/invitaciones" && (
            <p className="mb-4 text-sm text-primary">
              Entra con tu cuenta para revisar la invitación.
            </p>
          )}
          <AuthForm initialError={error} destination={destination} />
        </div>
      </div>
    </main>
  );
}
