import { InvitationForm } from "@/modules/auth/ui/forms";
import { lookupInvitation } from "@/modules/auth/invitations";
import { ROLE_LABEL, type Role } from "@/server/auth/permissions";
import { Alert } from "@/components/ui/card";

export const metadata = { title: "Invito" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await lookupInvitation(token);
  if (!invite) {
    return (
      <>
        <h1 className="mb-1 text-lg font-semibold">Invito non più valido</h1>
        <p className="mb-4 text-sm text-muted">Il link è scaduto, è già stato usato oppure è stato annullato. Chiedi a chi ti ha invitato di crearne uno nuovo.</p>
        <Alert kind="warning">Se avevi già accettato l&apos;invito, accedi direttamente dalla pagina di accesso.</Alert>
      </>
    );
  }
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Accetta l&apos;invito</h1>
      <p className="mb-4 text-sm text-muted">Sei stato invitato in <b className="text-foreground">{invite.orgName}</b> come {(ROLE_LABEL[invite.role as Role] ?? invite.role).toLowerCase()}.</p>
      <InvitationForm token={token} email={invite.email} />
    </>
  );
}
