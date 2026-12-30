import { redirect } from "next/navigation";
import { CONSTELLATIONS_PATH } from "@/modules/constellations/lib/context";
export default function Page() {
  redirect(CONSTELLATIONS_PATH);
}
