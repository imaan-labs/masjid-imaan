import { createClient, type SanityClient } from "@sanity/client";

type PublicSanityEnv = {
  PUBLIC_SANITY_PROJECT_ID?: string;
  PUBLIC_SANITY_DATASET?: string;
};

const metaEnv = (import.meta as ImportMeta & { env?: PublicSanityEnv }).env;

const projectId =
  metaEnv?.PUBLIC_SANITY_PROJECT_ID ||
  process.env.PUBLIC_SANITY_PROJECT_ID ||
  "zy8zabah";

const dataset =
  metaEnv?.PUBLIC_SANITY_DATASET ||
  process.env.PUBLIC_SANITY_DATASET ||
  "production";

export const PRAYER_SETTINGS_QUERY = `*[_type == "prayerSettings"][0]{
  title,
  fajr,
  dhuhr,
  asr,
  maghrib,
  isha,
  taraweeh,
  jumuahFirstLecture,
  jumuahFirstSalah,
  jumuahSecondLecture,
  jumuahSecondSalah,
  specialAnnouncement
}`;

export type PrayerSettings = {
  title: string;
  fajr: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  taraweeh: string;
  jumuahFirstLecture: string;
  jumuahFirstSalah: string;
  jumuahSecondLecture: string;
  jumuahSecondSalah: string;
  specialAnnouncement: string;
};

export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = {
  title: "Current Daily Schedule",
  fajr: "6:15 AM",
  dhuhr: "1:30 PM",
  asr: "5:00 PM",
  maghrib: "Sunset + 5 min",
  isha: "8:30 PM",
  taraweeh: "",
  jumuahFirstLecture: "1:15 PM",
  jumuahFirstSalah: "1:50 PM",
  jumuahSecondLecture: "2:15 PM",
  jumuahSecondSalah: "2:50 PM",
  specialAnnouncement: "",
};

function scheduleText(value: unknown, fallback: string) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export function resolvePrayerSettings(
  document: Partial<PrayerSettings> | null | undefined,
): PrayerSettings {
  const defaults = DEFAULT_PRAYER_SETTINGS;
  return {
    title: scheduleText(document?.title, defaults.title),
    fajr: scheduleText(document?.fajr, defaults.fajr),
    dhuhr: scheduleText(document?.dhuhr, defaults.dhuhr),
    asr: scheduleText(document?.asr, defaults.asr),
    maghrib: scheduleText(document?.maghrib, defaults.maghrib),
    isha: scheduleText(document?.isha, defaults.isha),
    taraweeh:
      typeof document?.taraweeh === "string" ? document.taraweeh.trim() : "",
    jumuahFirstLecture: scheduleText(
      document?.jumuahFirstLecture,
      defaults.jumuahFirstLecture,
    ),
    jumuahFirstSalah: scheduleText(
      document?.jumuahFirstSalah,
      defaults.jumuahFirstSalah,
    ),
    jumuahSecondLecture: scheduleText(
      document?.jumuahSecondLecture,
      defaults.jumuahSecondLecture,
    ),
    jumuahSecondSalah: scheduleText(
      document?.jumuahSecondSalah,
      defaults.jumuahSecondSalah,
    ),
    specialAnnouncement:
      typeof document?.specialAnnouncement === "string"
        ? document.specialAnnouncement.trim()
        : "",
  };
}

export const flyersQuery = `*[_type == "flyer" && !(_id in path("drafts.**")) && (!defined(status) || status == "active") && (!defined(expiryDate) || expiryDate >= now())] | order(coalesce(priority, 100) asc, publishDate desc) {
  _id,
  title,
  category,
  status,
  priority,
  actionLink,
  "imageUrl": image.asset->url
}`;

export type FlyerDocument = {
  _id: string;
  title: string;
  category?: string | null;
  status?: string | null;
  priority?: number | null;
  actionLink?: string | null;
  imageUrl?: string | null;
};

export type Flyer = {
  _id: string;
  title: string;
  category: string | null;
  actionLink: string | null;
  imageUrl: string;
  fullImageUrl: string;
};

export const sanityClient: SanityClient = createClient({
  projectId,
  dataset,
  apiVersion: "2024-01-01",
  useCdn: false,
  perspective: "published",
});

export function getSanityClient(): SanityClient {
  return sanityClient;
}

export function flyersFromDocuments(
  documents: FlyerDocument[] | null | undefined,
): Flyer[] {
  return (documents ?? []).flatMap((document) => {
    const imageUrl = document.imageUrl?.trim();
    if (!imageUrl) return [];

    return [
      {
        _id: document._id,
        title: document.title,
        category: document.category ?? null,
        actionLink: document.actionLink ?? null,
        imageUrl,
        fullImageUrl: imageUrl,
      },
    ];
  });
}

export const GALLERY_CATEGORIES = [
  { id: "community", label: "Community & Gatherings" },
  { id: "prayers", label: "Prayers & Taraweeh" },
  { id: "eid", label: "Eid & Celebrations" },
  { id: "facility", label: "Masjid Facility & Progress" },
] as const;

export const galleryCarouselQuery = `*[_type == "galleryImage"] | order(_createdAt desc)[0...12]{
  _id,
  title,
  category,
  "imageUrl": image.asset->url
}`;

export const galleryArchiveQuery = `*[_type == "galleryImage"] | order(date desc, _createdAt desc){
  _id,
  title,
  category,
  date,
  "imageUrl": image.asset->url
}`;

export type GalleryDocument = {
  _id: string;
  title: string;
  category?: string | null;
  date?: string | null;
  imageUrl?: string | null;
};

export type GalleryImage = {
  _id: string;
  title: string;
  category: string | null;
  date: string | null;
  imageUrl: string;
};

export function galleryCategoryLabel(category: string | null | undefined) {
  return (
    GALLERY_CATEGORIES.find((item) => item.id === category)?.label ??
    "Community & Gatherings"
  );
}

const CAMPAIGN_FIELDS = `{
  _id,
  title,
  shortLabel,
  description,
  deadline,
  scope,
  status,
  showOnKiosk,
  priority,
  goalAmount,
  raisedAmount,
  showProgressBar,
  donationUrl,
  isFeatured,
  "platform": platform->{
    _id,
    title,
    "slug": slug.current,
    subtitle,
    badge,
    order
  }
}`;

export const FEATURED_CAMPAIGN_QUERY = `*[_type == "campaign" && !(_id in path("drafts.**")) && (!defined(status) || status == "active") && scope in ["masjid", "both"] && isFeatured == true] | order(coalesce(priority, 100) asc, _createdAt desc)[0]${CAMPAIGN_FIELDS}`;

export const ACTIVE_CAMPAIGNS_QUERY = `*[_type == "campaign" && !(_id in path("drafts.**")) && scope in ["masjid", "both"]] | order(isFeatured desc, coalesce(priority, 100) asc, _createdAt desc)${CAMPAIGN_FIELDS}`;

export type DonationPlatformDocument = {
  _id?: string | null;
  title?: string | null;
  slug?: string | null;
  subtitle?: string | null;
  badge?: string | null;
  order?: number | null;
};

export type DonationPlatform = {
  key: string;
  title: string;
  subtitle: string;
  badge: string;
  order: number;
};

export type CampaignDocument = {
  _id?: string | null;
  title?: string | null;
  shortLabel?: string | null;
  description?: string | null;
  deadline?: string | null;
  scope?: string | null;
  status?: string | null;
  showOnKiosk?: boolean | null;
  priority?: number | null;
  goalAmount?: number | null;
  raisedAmount?: number | null;
  showProgressBar?: boolean | null;
  donationUrl?: string | null;
  isFeatured?: boolean | null;
  platform?: DonationPlatformDocument | null;
};

export type CampaignProgress = {
  title: string;
  description: string;
  deadline: string | null;
  goalAmount: number;
  raisedAmount: number;
  showProgressBar: boolean;
  donationUrl: string | null;
  platformTitle: string;
  platformKey: string;
};

export type ActiveCampaign = {
  _id: string;
  title: string;
  shortLabel: string;
  description: string;
  deadline: string | null;
  goalAmount: number;
  raisedAmount: number;
  showProgressBar: boolean;
  donationUrl: string;
  isFeatured: boolean;
  showOnKiosk: boolean;
  priority: number;
  platform: DonationPlatform;
};

export type PlatformCampaignGroup = {
  platform: DonationPlatform;
  campaigns: ActiveCampaign[];
};

export const CAMPAIGN_ZEFFY_URL =
  "https://www.zeffy.com/en-US/donation-form/contribute-to-imaan-masjid-property-purchase";

export const GENERAL_ZEFFY_URL =
  "https://www.zeffy.com/en-US/donation-form/7ee3d4a2-6e81-471d-8255-06f0d1f9be08";

export const DONORBOX_URL = "https://donorbox.org/donate-to-imaan";

export const DONORBOX_EMBED_URL = "https://donorbox.org/embed/donate-to-imaan";

export const LAUNCHGOOD_URL =
  "https://www.launchgood.com/v4/campaign/help_buying_a_land_for_masjid_in_melissa_tx";

export const GOFUNDME_URL =
  "https://giving.gofundme.com/campaign/874507/landing";

export const FACEBOOK_DONATE_URL =
  "https://www.facebook.com/donate/1849137833038335";

export const AMAZON_AFFILIATE_URL =
  "https://www.amazon.com/?&_encoding=UTF8&tag=imaan0bd-20&linkCode=ur2&linkId=c88e3ca8a369dd52a5e841cb314bc535&camp=1789&creative=9325";

const DEFAULT_PLATFORMS: Record<string, DonationPlatform> = {
  zeffy: {
    key: "zeffy",
    title: "Zeffy",
    subtitle: "0% platform fee · One-time or recurring",
    badge: "Recommended • 100% to Masjid",
    order: 1,
  },
  launchgood: {
    key: "launchgood",
    title: "LaunchGood",
    subtitle: "Community fundraising campaign",
    badge: "Campaign",
    order: 2,
  },
  gofundme: {
    key: "gofundme",
    title: "GoFundMe",
    subtitle: "Community giving page",
    badge: "Campaign",
    order: 3,
  },
  facebook: {
    key: "facebook",
    title: "Facebook",
    subtitle: "Give through Facebook",
    badge: "Campaign",
    order: 4,
  },
};

function normalizePlatformKey(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function inferPlatformKeyFromUrl(url: string | null | undefined): string {
  const lower = (url ?? "").toLowerCase();
  if (lower.includes("launchgood.com")) return "launchgood";
  if (lower.includes("gofundme.com")) return "gofundme";
  if (lower.includes("facebook.com") || lower.includes("fb.com")) {
    return "facebook";
  }
  return "zeffy";
}

export function resolveDonationPlatform(
  platform: DonationPlatformDocument | null | undefined,
  donationUrl?: string | null,
): DonationPlatform {
  const rawKey = platform?.slug?.trim() || platform?.title?.trim() || "";
  const key = rawKey
    ? normalizePlatformKey(rawKey)
    : inferPlatformKeyFromUrl(donationUrl);
  const preset = DEFAULT_PLATFORMS[key];
  const title =
    platform?.title?.trim() || preset?.title || (rawKey ? rawKey : "Zeffy");
  const subtitle =
    platform?.subtitle?.trim() || preset?.subtitle || `Give via ${title}`;
  const badge = platform?.badge?.trim() || preset?.badge || "Campaign";
  const order =
    typeof platform?.order === "number"
      ? platform.order
      : (preset?.order ?? 100);
  return { key, title, subtitle, badge, order };
}

export const FALLBACK_CAMPAIGN: CampaignProgress = {
  title: "Phase 2 Building & Property Expansion Fund",
  description: "",
  deadline: null,
  goalAmount: 400000,
  raisedAmount: 150000,
  showProgressBar: true,
  donationUrl: CAMPAIGN_ZEFFY_URL,
  platformTitle: "Zeffy",
  platformKey: "zeffy",
};

export const DEFAULT_SECONDARY_CAMPAIGNS: ActiveCampaign[] = [
  {
    _id: "default-launchgood-property",
    title: "Help buy land for the masjid",
    shortLabel: "Help buy land for the masjid",
    description:
      "Support the Melissa land purchase campaign through LaunchGood.",
    deadline: null,
    goalAmount: 0,
    raisedAmount: 0,
    showProgressBar: false,
    donationUrl: LAUNCHGOOD_URL,
    isFeatured: false,
    showOnKiosk: true,
    priority: 10,
    platform: {
      ...DEFAULT_PLATFORMS.launchgood,
      badge: "Property Campaign",
    },
  },
  {
    _id: "default-gofundme-property",
    title: "Community giving page",
    shortLabel: "Community giving page",
    description:
      "Contribute through the GoFundMe campaign for the masjid property effort.",
    deadline: null,
    goalAmount: 0,
    raisedAmount: 0,
    showProgressBar: false,
    donationUrl: GOFUNDME_URL,
    isFeatured: false,
    showOnKiosk: true,
    priority: 20,
    platform: {
      ...DEFAULT_PLATFORMS.gofundme,
      badge: "Property Campaign",
    },
  },
  {
    _id: "default-facebook-property",
    title: "Give through Facebook",
    shortLabel: "Give through Facebook",
    description:
      "Support the masjid property campaign with a Facebook donation.",
    deadline: null,
    goalAmount: 0,
    raisedAmount: 0,
    showProgressBar: false,
    donationUrl: FACEBOOK_DONATE_URL,
    isFeatured: false,
    showOnKiosk: true,
    priority: 30,
    platform: {
      ...DEFAULT_PLATFORMS.facebook,
      badge: "Property Campaign",
    },
  },
];

export const FALLBACK_ACTIVE_CAMPAIGNS: ActiveCampaign[] = [
  {
    _id: "fallback-property-zeffy",
    title: "Property Acquisition Fund",
    shortLabel: "Property",
    description: "Land & permanent facility campaign",
    deadline: null,
    goalAmount: 400000,
    raisedAmount: 150000,
    showProgressBar: true,
    donationUrl: CAMPAIGN_ZEFFY_URL,
    isFeatured: true,
    showOnKiosk: true,
    priority: 1,
    platform: DEFAULT_PLATFORMS.zeffy,
  },
  ...DEFAULT_SECONDARY_CAMPAIGNS,
];

export function resolveCampaign(
  document: CampaignDocument | null | undefined,
): CampaignProgress {
  const title =
    typeof document?.title === "string" ? document.title.trim() : "";
  if (!title) return FALLBACK_CAMPAIGN;
  const goalAmount =
    typeof document?.goalAmount === "number" ? document.goalAmount : 0;
  const raisedAmount =
    typeof document?.raisedAmount === "number" ? document.raisedAmount : 0;
  const description =
    typeof document?.description === "string"
      ? document.description.trim()
      : "";
  const deadline =
    typeof document?.deadline === "string" && document.deadline.trim()
      ? document.deadline.trim()
      : null;
  const donationUrl =
    typeof document?.donationUrl === "string" && document.donationUrl.trim()
      ? document.donationUrl.trim()
      : null;
  const platform = resolveDonationPlatform(document?.platform, donationUrl);
  return {
    title,
    description,
    deadline,
    goalAmount,
    raisedAmount,
    showProgressBar:
      document?.isFeatured === true &&
      document?.showProgressBar !== false &&
      goalAmount > 0,
    donationUrl,
    platformTitle: platform.title,
    platformKey: platform.key,
  };
}

export function resolveFeaturedCampaign(
  document: CampaignDocument | null | undefined,
): CampaignProgress | null {
  if (!document) return null;
  if (document.status === "inactive") return null;
  if (document.isFeatured !== true) return null;
  const title = typeof document.title === "string" ? document.title.trim() : "";
  if (!title) return null;
  return resolveCampaign(document);
}

export function resolveActiveCampaigns(
  documents: CampaignDocument[] | null | undefined,
): ActiveCampaign[] {
  const managedPlatforms = new Set<string>();
  const active: ActiveCampaign[] = [];

  for (const document of documents ?? []) {
    const donationUrl =
      typeof document.donationUrl === "string"
        ? document.donationUrl.trim()
        : "";
    const platform = resolveDonationPlatform(document.platform, donationUrl);
    managedPlatforms.add(platform.key);

    if (document.status === "inactive") continue;
    const title =
      typeof document.title === "string" ? document.title.trim() : "";
    if (!title || !donationUrl) continue;

    const shortLabel =
      typeof document.shortLabel === "string" && document.shortLabel.trim()
        ? document.shortLabel.trim()
        : title;
    const description =
      typeof document.description === "string"
        ? document.description.trim()
        : "";
    const deadline =
      typeof document.deadline === "string" && document.deadline.trim()
        ? document.deadline.trim()
        : null;
    const goalAmount =
      typeof document.goalAmount === "number" ? document.goalAmount : 0;
    const raisedAmount =
      typeof document.raisedAmount === "number" ? document.raisedAmount : 0;
    const isFeatured = document.isFeatured === true;

    active.push({
      _id: document._id?.trim() || `${platform.key}-${donationUrl}`,
      title,
      shortLabel,
      description,
      deadline,
      goalAmount,
      raisedAmount,
      showProgressBar:
        isFeatured && document.showProgressBar !== false && goalAmount > 0,
      donationUrl,
      isFeatured,
      showOnKiosk: document.showOnKiosk !== false,
      priority: typeof document.priority === "number" ? document.priority : 100,
      platform,
    });
  }

  for (const fallback of DEFAULT_SECONDARY_CAMPAIGNS) {
    if (!managedPlatforms.has(fallback.platform.key)) {
      active.push(fallback);
    }
  }

  return active;
}

export function groupCampaignsByPlatform(
  campaigns: ActiveCampaign[],
): PlatformCampaignGroup[] {
  const groups = new Map<string, PlatformCampaignGroup>();

  for (const campaign of campaigns) {
    const existing = groups.get(campaign.platform.key);
    if (existing) {
      existing.campaigns.push(campaign);
    } else {
      groups.set(campaign.platform.key, {
        platform: campaign.platform,
        campaigns: [campaign],
      });
    }
  }

  return Array.from(groups.values()).sort((a, b) => {
    if (a.platform.order !== b.platform.order) {
      return a.platform.order - b.platform.order;
    }
    return a.platform.title.localeCompare(b.platform.title);
  });
}

export function toCampaignProgress(campaign: ActiveCampaign): CampaignProgress {
  return {
    title: campaign.title,
    description: campaign.description,
    deadline: campaign.deadline,
    goalAmount: campaign.goalAmount,
    raisedAmount: campaign.raisedAmount,
    showProgressBar: campaign.showProgressBar,
    donationUrl: campaign.donationUrl,
    platformTitle: campaign.platform.title,
    platformKey: campaign.platform.key,
  };
}

export function galleryFromDocuments(
  documents: GalleryDocument[] | null | undefined,
): GalleryImage[] {
  return (documents ?? []).flatMap((document) => {
    if (!document.imageUrl || !document.title) return [];
    return [
      {
        _id: document._id,
        title: document.title,
        category: document.category ?? null,
        date: document.date ?? null,
        imageUrl: document.imageUrl,
      },
    ];
  });
}
