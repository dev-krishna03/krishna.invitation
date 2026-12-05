import { createClient } from "@/lib/supabase/server";
import { prisma } from "@/lib/prisma";
import {
  InvitationStudioEditor,
  type StudioEditorMode,
  type InvitationPage,
} from "@/components/editor/InvitationStudioEditor";

export const metadata = {
  title: "Visual Invitation Studio Editor • Krishna Invitations",
  description:
    "Design digital invitations with Canva-style frames, custom motifs, music, and real-time mobile preview.",
};

export default async function UniversalStudioEditorPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string; templateId?: string; invitationId?: string; mode?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let detectedMode: StudioEditorMode = "guest";
  if (sp.mode && ["guest", "host", "creator", "company", "admin"].includes(sp.mode)) {
    detectedMode = sp.mode as StudioEditorMode;
  } else if (user) {
    const role = (user.user_metadata?.role || user.app_metadata?.role || "USER") as string;
    if (role === "SUPER_ADMIN") detectedMode = "admin";
    else if (role === "COMPANY_ADMIN") detectedMode = "company";
    else detectedMode = sp.templateId ? "creator" : "host";
  }

  let initialTitle: string | undefined;
  let initialTemplateSlug = sp.template;
  let initialPages: InvitationPage[] | undefined;

  if (sp.invitationId) {
    const inv = await prisma.invitation.findUnique({
      where: { id: sp.invitationId },
      include: { template: true },
    });
    if (inv) {
      initialTitle = inv.title;
      initialTemplateSlug = inv.template?.slug;
      const d = inv.data as { studioPages?: InvitationPage[] } | null;
      if (d?.studioPages && Array.isArray(d.studioPages)) {
        initialPages = d.studioPages;
      }
    }
  } else if (sp.templateId || sp.template) {
    const tpl = sp.templateId
      ? await prisma.template.findUnique({ where: { id: sp.templateId } })
      : await prisma.template.findUnique({ where: { slug: sp.template } });
    if (tpl) {
      initialTitle = `${tpl.name} • Studio Draft`;
      initialTemplateSlug = tpl.slug;
    }
  }

  return (
    <InvitationStudioEditor
      mode={detectedMode}
      initialTitle={initialTitle}
      initialTemplateSlug={initialTemplateSlug}
      templateId={sp.templateId}
      invitationId={sp.invitationId}
      initialPages={initialPages}
      userRole={user?.user_metadata?.role || "GUEST"}
      userName={user?.user_metadata?.name || user?.email || "Guest Designer"}
    />
  );
}
