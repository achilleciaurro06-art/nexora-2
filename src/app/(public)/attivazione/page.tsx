import { redirect } from "next/navigation";

/** Vecchio indirizzo: la registrazione con codice di attivazione vive in /registrazione. */
export default function ActivationPage() {
  redirect("/registrazione");
}
