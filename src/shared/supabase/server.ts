import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseConfig } from "./config";
import type { Database } from "./database";
export async function serverClient() {
  if (!supabaseConfig) throw new Error("Supabase no configurado.");
  const store = await cookies();
  return createServerClient<Database>(supabaseConfig.url, supabaseConfig.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (values) => {
        try {
          values.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          /* Los Server Components no modifican cookies; middleware renueva la sesión. */
        }
      },
    },
  });
}
