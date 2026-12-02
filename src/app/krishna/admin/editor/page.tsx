import { prisma } from "@/lib/prisma";
import { InvitationStudioEditor } from "@/components/editor/InvitationStudioEditor";

export const metadata = {
  title: "Super Admin Visual Studio Editor • Krishna Invitations",
};

export default async function AdminStudioEditorPage({
  searchParams,
}: {
  searchParams: Promise<{ templateId?: string; template?: string }>;
}) {
  const sp = await searchParams;
  let initialTitle: string | undefined;
  let initialTemplateSlug = sp.template;

  if (sp.templateId || sp.template) {
    const tpl = sp.templateId
      ? await prisma.template.findUnique({ where: { id: sp.templateId } })
      : await prisma.template.findUnique({ where: { slug: sp.template } });
    if (tpl) {
      initialTitle = tpl.name;
      initialTemplateSlug = tpl.slug;
    }
  }

  return (
    <InvitationStudioEditor
      mode="admin"
      backHref="/krishna/admin/templates"
      backLabel="Return to Admin Templates"
      initialTitle={initialTitle}
      initialTemplateSlug={initialTemplateSlug}
      templateId={sp.templateId}
      userRole="SUPER_ADMIN"
      userName="Super Admin"
      creatorFeePct={0}
    />
  );
}
