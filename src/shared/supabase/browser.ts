import { createBrowserClient } from "@supabase/ssr";
import { supabaseConfig } from "./config";
import type { Database } from "./database";
export function browserClient() {
  if (!supabaseConfig) throw new Error("Configura Supabase para guardar recuerdos.");
  return createBrowserClient<Database>(supabaseConfig.url, supabaseConfig.key);
}
