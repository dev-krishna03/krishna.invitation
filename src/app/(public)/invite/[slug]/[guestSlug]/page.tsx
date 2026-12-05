import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getIntegration } from "@/lib/settings";
import { getTemplate } from "@/templates/registry";
import { RsvpForm } from "@/components/RsvpForm";
import { EventEndedView } from "@/components/invite/EventEndedView";
import { GuestExtrasSuite } from "@/components/invite/GuestExtrasSuite";
import { humanizeGuestSlug } from "@/lib/guest-slug";
import { LanguageSwitcher } from "@/components/public/LanguageSwitcher";
import { getActiveRequestLocale } from "@/lib/i18n-server";
import { getMessages, LOCALE_META, normalizeLocale } from "@/lib/i18n";

type Params = Promise<{ slug: string; guestSlug: string }>;
type SearchParams = Promise<{ lang?: string }>;

export default async function GuestInvitePage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}) {
  const [{ slug, guestSlug }, query] = await Promise.all([params, searchParams]);

  const invitation = await prisma.invitation.findUnique({
    where: { slug },
    include: {
      template: true,
      events: { orderBy: { sort_order: "asc" } },
      photos: { orderBy: { sort_order: "asc" } },
      wishes: { where: { is_approved: true }, orderBy: { created_at: "desc" } },
    },
  });
  if (!invitation || !invitation.is_published) notFound();

  // If expired, show celebration recap
  if (invitation.expires_at && invitation.expires_at < new Date()) {
    const rawData = (invitation.data as Record<string, unknown>) || {};
    const primary = (rawData.primaryName as string) || "";
    const secondary = (rawData.secondaryName as string) || "";
    const names = primary && secondary ? `${primary} & ${secondary}` : primary || secondary;
    const dateStr = (rawData.eventDate as string) || (invitation.events[0]?.date ? new Date(invitation.events[0].date).toLocaleDateString() : undefined);
    const venue = (rawData.venueName as string) || invitation.events[0]?.venue || undefined;

    return (
      <EventEndedView
        title={invitation.title}
        eventType={invitation.event_type}
        names={names}
        dateStr={dateStr}
        venue={venue}
        photos={invitation.photos}
      />
    );
  }

  const guest = await prisma.guest.findUnique({
    where: { invitation_id_slug: { invitation_id: invitation.id, slug: guestSlug } },
  });

  // Always personalize the card even if sent via an instant name-based URL without pre-adding to DB
  const effectiveGuestName = guest?.name || humanizeGuestSlug(guestSlug);

  const registered = getTemplate(invitation.template.slug);
  if (!registered) notFound();
  const { Component } = registered;

  const maps = await getIntegration("google-maps");
  const mapApiKey = (maps?.api_key as string | undefined) ?? undefined;

  // Filter events if guest is scoped to specific ceremonies
  const filteredEvents =
    guest?.invited_events && guest.invited_events.length > 0
      ? invitation.events.filter((e) => guest.invited_events.includes(e.id) || guest.invited_events.includes(e.name))
      : invitation.events;

  const data = {
    ...(invitation.data as Record<string, unknown>),
    events: filteredEvents,
    photos: invitation.photos,
  };

  const formattedEvents = invitation.events.map((e) => ({
    id: e.id,
    name: e.name,
    venue: e.venue,
    date: e.date ? e.date.toISOString() : null,
    start_time: e.start_time,
    end_time: e.end_time,
  }));

  const formattedWishes = invitation.wishes.map((w) => ({
    id: w.id,
    author_name: w.author_name,
    message: w.message,
    photo_url: w.photo_url,
    created_at: w.created_at.toISOString(),
  }));

  const cookieLocale = await getActiveRequestLocale(normalizeLocale(invitation.locale));
  const effectiveLocale = query.lang
    ? normalizeLocale(query.lang, cookieLocale)
    : cookieLocale;
  const tInvite = getMessages(effectiveLocale).invite;

  return (
    <div
      lang={effectiveLocale}
      className={`${invitation.is_protected ? "select-none " : ""}${LOCALE_META[effectiveLocale].fontHintClass}`}
    >
      {/* Personalized Name-Based Guest Greeting Ribbon + Language Switcher */}
      <div className="bg-gradient-to-r from-[#12042F] via-[#311068] to-[#6520EE] px-4 py-2 text-xs font-semibold text-white shadow-sm">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2">
          <div className="mx-auto sm:mx-0">
            <span className="text-amber-300 mr-1.5">✦</span>
            <span>{tInvite.personalRibbonPrefix} </span>
            <span className="font-bold text-amber-200 underline decoration-amber-400/60 underline-offset-4">
              {effectiveGuestName}
            </span>
            <span className="text-amber-300 ml-1.5">✦</span>
          </div>
          <LanguageSwitcher locale={effectiveLocale} variant="pills" />
        </div>
      </div>
      <Component data={data} guestName={effectiveGuestName} mapApiKey={mapApiKey} locale={effectiveLocale} />
      <RsvpForm slug={slug} guestSlug={guestSlug} prefilledName={effectiveGuestName} locale={effectiveLocale} />
      <GuestExtrasSuite
        invitationId={invitation.id}
        slug={slug}
        title={invitation.title}
        events={formattedEvents}
        initialLocale={effectiveLocale}
        guest={
          guest
            ? {
                id: guest.id,
                name: guest.name,
                slug: guest.slug,
                invited_events: guest.invited_events,
                is_family: guest.is_family,
                family_members: guest.family_members,
                meal_preference: guest.meal_preference,
                plus_count: guest.plus_count,
                travel_details: guest.travel_details,
              }
            : null
        }
        initialWishes={formattedWishes}
        giftUpiId={invitation.gift_upi_id}
        giftNotes={invitation.gift_notes}
      />
    </div>
  );
}
