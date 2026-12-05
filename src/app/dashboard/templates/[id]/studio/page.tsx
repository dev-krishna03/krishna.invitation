import { createClient } from "@/lib/supabase/server";
import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { ensureCreatorSubscription } from "@/lib/workspace";
import { InvitationStudioEditor } from "@/components/editor/InvitationStudioEditor";

export const metadata = {
  title: "Creator Studio Design Editor • Krishna Invitations",
};

export default async function CreatorTemplateStudioPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/dashboard/templates");

  const { id } = await params;
  const template = await prisma.template.findUnique({ where: { id } });
  if (!template) notFound();

  const sub = await ensureCreatorSubscription(user.id).catch(() => null);
  const feePct = sub?.plan?.platform_fee_pct ?? 10;

  return (
    <InvitationStudioEditor
      mode="creator"
      backHref={`/dashboard/templates/${template.id}/edit`}
      backLabel="Back to Template Details"
      initialTitle={template.name}
      initialTemplateSlug={template.slug}
      templateId={template.id}
      userRole="USER"
      userName={user.user_metadata?.name || user.email}
      creatorFeePct={feePct}
    />
  );
}
