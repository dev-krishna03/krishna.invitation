import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ensureCreatorSubscription } from "@/lib/workspace";
import {
  InvitationStudioEditor,
  type InvitationPage,
} from "@/components/editor/InvitationStudioEditor";

export const metadata = {
  title: "Host & Creator Visual Studio • Krishna Invitations",
};

export default async function DashboardEditorPage({
  searchParams,
}: {
  searchParams: Promise<{ invitationId?: string; templateId?: string; template?: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/editor");

  const sp = await searchParams;
  const sub = await ensureCreatorSubscription(user.id).catch(() => null);
  const feePct = sub?.plan?.platform_fee_pct ?? 10;

  let initialTitle: string | undefined;
  let initialTemplateSlug = sp.template;
  let initialPages: InvitationPage[] | undefined;
  let backHref = "/dashboard";
  let mode: "host" | "creator" = "host";

  if (sp.invitationId) {
    const inv = await prisma.invitation.findUnique({
      where: { id: sp.invitationId },
      include: { template: true },
    });
    if (inv) {
      initialTitle = inv.title;
      initialTemplateSlug = inv.template?.slug;
      backHref = `/dashboard/invitations/${inv.id}`;
      const d = inv.data as { studioPages?: InvitationPage[] } | null;
      if (d?.studioPages && Array.isArray(d.studioPages)) {
        initialPages = d.studioPages;
      }
    }
  } else if (sp.templateId) {
    mode = "creator";
    backHref = `/dashboard/templates/${sp.templateId}/edit`;
    const tpl = await prisma.template.findUnique({ where: { id: sp.templateId } });
    if (tpl) {
      initialTitle = tpl.name;
      initialTemplateSlug = tpl.slug;
    }
  }

  return (
    <InvitationStudioEditor
      mode={mode}
      backHref={backHref}
      initialTitle={initialTitle}
      initialTemplateSlug={initialTemplateSlug}
      invitationId={sp.invitationId}
      templateId={sp.templateId}
      initialPages={initialPages}
      userRole="USER"
      userName={user.user_metadata?.name || user.email}
      creatorFeePct={feePct}
    />
  );
}
