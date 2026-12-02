import { InvitationStudioEditor } from "@/components/editor/InvitationStudioEditor";

export const metadata = {
  title: "Visual Invitation Studio • Agency Studio",
  description: "Visual drag-and-drop invitation card editor with animation, sacred motifs, and celebratory soundtracks.",
};

export default async function CompanyEditorPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string; templateId?: string }>;
}) {
  const sp = await searchParams;
  return (
    <InvitationStudioEditor
      mode="company"
      backHref="/company"
      backLabel="Return to Agency Studio"
      initialTemplateSlug={sp.template}
      templateId={sp.templateId}
      userRole="COMPANY_ADMIN"
    />
  );
}
