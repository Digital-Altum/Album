const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (Boolean(url) !== Boolean(key))
  throw new Error("Completa ambas variables públicas de Supabase.");
export const supabaseConfig = url && key ? { url, key } : null;
