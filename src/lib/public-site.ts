import { prisma } from "./prisma";
import { getSetting } from "./settings";
import { ALL_SUPPORTED_LOCALES, normalizeLocale, type SupportedLocale } from "./i18n";

export interface PublicPolicyLink {
  slug: string;
  title: string;
  version: string;
}

export interface PublicSiteConfig {
  brandName: string;
  brandDotPart: string;
  tagline: string;
  copyrightText: string;
  announcementEnabled: boolean;
  announcementText: string;
  announcementCta: string;
  announcementHref: string;
  heroBadge: string;
  heroHeadline: string;
  heroHighlight: string;
  heroSubheadline: string;
  supportEmail: string;
  whatsappNumber: string;
  supportHours: string;
  responseTimeText: string;
  officeAddress: string;
  instagramUrl: string;
  youtubeUrl: string;
  aboutBadge: string;
  aboutTitle: string;
  aboutSubtitle: string;
  aboutStory: string;
  aboutMission: string;
  statInvitesSent: string;
  statRsvpsTracked: string;
  statPaperSaved: string;
  statLanguages: string;
  maintenanceEnabled: boolean;
  maintenanceMessage: string;
  defaultMetaTitle: string;
  defaultMetaDescription: string;
  defaultLocale: SupportedLocale;
  enabledLocales: SupportedLocale[];
}

export const DEFAULT_PUBLIC_SITE_CONFIG: PublicSiteConfig = {
  brandName: "krishna",
  brandDotPart: ".invites",
  tagline:
    "Create a beautiful digital web invitation for your wedding and celebrations in minutes. Send personalized WhatsApp links with music, Google Maps directions, and 1-tap RSVPs.",
  copyrightText: "krishna.invites. Digital website invites.",
  announcementEnabled: false,
  announcementText: "Festive Wedding Season Offer: Use code SHUBH20 for 20% off",
  announcementCta: "Explore Templates",
  announcementHref: "/gallery",
  heroBadge: "Make your first impression unforgettable",
  heroHeadline: "Beautiful digital website invites for every",
  heroHighlight: "celebration.",
  heroSubheadline:
    "Create an elegant interactive invitation website with your love story, multi-event schedules, background music, 1-tap Google Maps, and personalised links sent directly on WhatsApp.",
  supportEmail: "support@krishnainvites.com",
  whatsappNumber: "+91 98765 43210",
  supportHours: "Mon-Sat, 9am - 8pm IST",
  responseTimeText: "We respond to all requests within 2 hours",
  officeAddress: "402, Royal Icon Trade Center, SG Highway, Ahmedabad, Gujarat 380054",
  instagramUrl: "https://instagram.com",
  youtubeUrl: "https://youtube.com",
  aboutBadge: "Our Vision & Heritage",
  aboutTitle: "Honoring Sacred Traditions with Modern Elegance",
  aboutSubtitle:
    "We believe every Indian celebration—from a sacred Gruh Vastu to a magnificent Big Fat Indian Wedding—deserves an invitation that feels as heartfelt, joyful, and regal as the celebration itself.",
  aboutStory:
    "For generations, Indian wedding and festive invitations were mailed on intricate paper cards with mithai boxes. While beautiful, they often got lost in transit, lacked interactive maps, and left hosts in the dark about how many guests were actually attending.",
  aboutMission:
    "We set out to preserve everything families love about traditional invites—the auspicious mantras, sacred fonts, royal motifs, and ceremonial music—while empowering hosts with the conveniences of modern technology: instant WhatsApp delivery, 1-tap Google Maps navigation, photo galleries, and real-time RSVP management.",
  statInvitesSent: "50,000+",
  statRsvpsTracked: "1.2M+",
  statPaperSaved: "100%",
  statLanguages: "14+",
  maintenanceEnabled: false,
  maintenanceMessage:
    "Scheduled platform enhancement in progress — live guest invitations remain accessible without interruption.",
  defaultMetaTitle: "Invitation • Luxury Digital Invitations for Every Celebration",
  defaultMetaDescription:
    "Design and share bespoke digital invitations for Weddings, Gruh Vastu, Engagements, Baby Showers, Birthdays, and cultural festivities with instant WhatsApp RSVPs.",
  defaultLocale: "en",
  enabledLocales: ["en", "gu", "hi"],
};

export async function getPublicSiteConfig(): Promise<PublicSiteConfig> {
  try {
    const [stored, legacySiteName, legacySupportEmail, legacyAbout] = await Promise.all([
      getSetting<Partial<PublicSiteConfig>>("public_site_config"),
      getSetting<string>("site_name"),
      getSetting<string>("support_email"),
      getSetting<string>("about_content"),
    ]);

    const raw = stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
    const validEnabled = Array.isArray(raw.enabledLocales)
      ? raw.enabledLocales
          .map((l) => normalizeLocale(l))
          .filter((v, idx, arr) => arr.indexOf(v) === idx)
      : ALL_SUPPORTED_LOCALES;
    const enabledLocales = validEnabled.length > 0 ? validEnabled : ALL_SUPPORTED_LOCALES;
    const defaultLocaleCandidate = normalizeLocale(raw.defaultLocale, "en");
    const defaultLocale = enabledLocales.includes(defaultLocaleCandidate)
      ? defaultLocaleCandidate
      : enabledLocales[0];

    return {
      ...DEFAULT_PUBLIC_SITE_CONFIG,
      ...raw,
      defaultLocale,
      enabledLocales,
      brandName: raw.brandName || (legacySiteName ? legacySiteName.split(".")[0] : "") || DEFAULT_PUBLIC_SITE_CONFIG.brandName,
      supportEmail: raw.supportEmail || legacySupportEmail || DEFAULT_PUBLIC_SITE_CONFIG.supportEmail,
      aboutStory: raw.aboutStory || legacyAbout || DEFAULT_PUBLIC_SITE_CONFIG.aboutStory,
    };
  } catch {
    return DEFAULT_PUBLIC_SITE_CONFIG;
  }
}

export async function getPublishedPolicyLinks(): Promise<PublicPolicyLink[]> {
  try {
    const rows = await prisma.policy.findMany({
      where: { is_published: true },
      select: { slug: true, title: true, version: true },
      orderBy: { title: "asc" },
    });
    return rows;
  } catch {
    return [];
  }
}
