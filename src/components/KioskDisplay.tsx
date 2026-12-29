"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import QRCode from "qrcode";
import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes as AdhanPrayerTimes,
} from "adhan";
import { MoonPhase } from "astronomy-engine";
import { getActiveSalah, islamicMidnight } from "@/src/lib/activeSalah";
import { normalizeUrl } from "@/src/lib/browser";
import {
  displayThemeVars,
  getDisplayThemeMode,
  readDisplayThemeOverride,
  type DisplayThemeMode,
} from "@/src/lib/displayTheme";
import { resolveIqamahRows } from "@/src/lib/iqamahTime";
import { MELISSA } from "@/src/lib/melissa";
import {
  hijriFromDate,
  hijriLabel,
  nextNotable,
  type UpcomingDate,
} from "@/src/lib/lunar/calendarData";
import { monthExpectation, moonSummary } from "@/src/lib/lunar/hilalWatch";
import { shouldShowTaraweeh } from "@/src/lib/lunar/ramadanSeason";
import {
  ACTIVE_CAMPAIGNS_QUERY,
  DONORBOX_URL,
  GENERAL_ZEFFY_URL,
  PRAYER_SETTINGS_QUERY,
  flyersQuery,
  getSanityClient,
  groupCampaignsByPlatform,
  resolveActiveCampaigns,
  resolvePrayerSettings,
  toCampaignProgress,
  type ActiveCampaign,
  type CampaignDocument,
  type CampaignProgress,
  type FlyerDocument,
  type PrayerSettings,
} from "@/src/lib/sanity";
const REFRESH_MS = 300_000;
const SLIDE_MS = 60_000;
const RELOAD_CHECK_MS = 15_000;
const SWIPE_PX = 40;
const EXIT_TAPS = 5;
const EXIT_WINDOW_MS = 3_000;
const EXIT_IDLE_MS = 10_000;
const TIME_ZONE = MELISSA.timeZone;
const coordinates = new Coordinates(MELISSA.lat, MELISSA.lng);

const CATEGORY_LABELS: Record<string, string> = {
  general: "General Announcement",
  sessions: "Interactive Sessions / Lectures",
  ramadan: "Ramadan Services & Taraweeh",
  eid: "Eid Celebrations & Prayers",
  youth: "Youth & Kids",
  sisters: "Sisters Program",
  fundraiser: "Fundraiser",
};

const ZELLE_CARDS = [
  { label: "Operations & Sadaqah", email: "donate@imaanmasjid.org" },
  { label: "Property Acquisition", email: "helpbuild@imaanmasjid.org" },
] as const;

type KioskFlyer = {
  _id: string;
  title: string;
  category: string | null;
  imageUrl: string;
};

type LunarSnapshot = {
  key: string;
  hijri: string;
  phaseName: string;
  illuminationPercent: number;
  ageDays: number;
  phaseAngle: number;
  expectation: string | null;
  upcoming: UpcomingDate | null;
};

function formatTime(date: Date) {
  return date.toLocaleTimeString("en-US", {
    timeZone: TIME_ZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

function formatClock(date: Date) {
  return date
    .toLocaleTimeString("en-US", {
      timeZone: TIME_ZONE,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true,
    })
    .replace(/[\u202f\u00a0]/g, " ");
}

function chicagoClock(date: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  const hour = value("hour") === 24 ? 0 : value("hour");
  return { hour, minute: value("minute"), second: value("second") };
}

function chicagoMinutes(date: Date) {
  const clock = chicagoClock(date);
  return clock.hour * 60 + clock.minute;
}

function clockInstant(label: string, sameDay: Date) {
  const match = label
    .replace(/\u202f/g, " ")
    .trim()
    .match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3].toUpperCase();
  if (hour > 12 || minute > 59) return null;
  if (meridiem === "PM" && hour !== 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;
  const targetMinutes = hour * 60 + minute;
  return new Date(
    sameDay.getTime() + (targetMinutes - chicagoMinutes(sameDay)) * 60 * 1000,
  );
}

function resolvePrayerOffset(
  settingStr: string | undefined,
  baseTime: Date,
): { time: string; note?: string } {
  if (!settingStr?.trim()) return { time: "" };
  const match = settingStr.match(/\+\s*(\d+)\s*(?:min|m)?/i);
  if (!match) return { time: settingStr };
  const minutesToAdd = parseInt(match[1], 10);
  const computed = new Date(baseTime.getTime() + minutesToAdd * 60 * 1000);
  return { time: formatTime(computed), note: settingStr };
}

function offsetBase(label: string, sunset: Date, maghrib: Date, isha: Date) {
  const anchor = label.match(/^(sunset|maghrib|isha)/i)?.[1].toLowerCase();
  if (anchor === "maghrib") return maghrib;
  if (anchor === "isha") return isha;
  return sunset;
}

function melissaCalendarDate(now: Date) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value);
  return new Date(value("year"), value("month") - 1, value("day"), 12, 0, 0);
}

function countdownClock(now: Date, targetSortKey: number) {
  const clock = chicagoClock(now);
  const nowSeconds = clock.hour * 3600 + clock.minute * 60 + clock.second;
  const remaining = Math.max(0, targetSortKey * 60 - nowSeconds);
  const hours = Math.floor(remaining / 3600);
  const minutes = Math.floor((remaining % 3600) / 60);
  const seconds = remaining % 60;
  return `${hours}h ${String(minutes).padStart(2, "0")}m ${String(seconds).padStart(2, "0")}s`;
}

function prayerWindows(
  times: AdhanPrayerTimes,
  timesHanafi: AdhanPrayerTimes,
  nextFajr: Date,
) {
  const midnight = islamicMidnight(times.maghrib, nextFajr);
  const standardAsr = formatTime(times.asr);
  const hanafiAsr = formatTime(timesHanafi.asr);
  const until: Record<string, string> = {
    Dhuhr: `${standardAsr} / ${hanafiAsr}`,
    Asr: formatTime(times.maghrib),
    Maghrib: formatTime(times.isha),
    Isha: `Midnight ${formatTime(midnight)}`,
  };
  return { sunrise: formatTime(times.sunrise), until };
}

function adhanNote(
  name: string,
  timesKarachi: AdhanPrayerTimes,
  times15: AdhanPrayerTimes,
  timesHanafi: AdhanPrayerTimes,
) {
  if (name === "Fajr") {
    return `18°: ${formatTime(timesKarachi.fajr)} | 15°: ${formatTime(times15.fajr)}`;
  }
  if (name === "Dhuhr") return formatTime(timesKarachi.dhuhr);
  if (name === "Asr") {
    return `Standard: ${formatTime(timesKarachi.asr)} | Hanafi: ${formatTime(timesHanafi.asr)}`;
  }
  if (name === "Maghrib") return formatTime(timesKarachi.maghrib);
  if (name === "Taraweeh") return "After Isha";
  return `18°: ${formatTime(timesKarachi.isha)} | 15°: ${formatTime(times15.isha)}`;
}

function categoryLabel(category: string | null) {
  if (!category) return "Community";
  return CATEGORY_LABELS[category] ?? category;
}

function moonLitPath(phaseAngle: number) {
  const phase = (((phaseAngle % 360) + 360) % 360) / 360;
  const cx = 20;
  const cy = 20;
  const radius = 16;
  const terminator = Math.abs(Math.cos(phase * Math.PI * 2)) * radius;
  const top = `${cx} ${cy - radius}`;
  const bottom = `${cx} ${cy + radius}`;

  if (terminator < 0.4) {
    const outer = phase <= 0.5 ? 1 : 0;
    return `M ${top} A ${radius} ${radius} 0 0 ${outer} ${bottom} L ${top} Z`;
  }

  if (phase <= 0.5) {
    const sweep = phase < 0.25 ? 0 : 1;
    return `M ${top} A ${radius} ${radius} 0 0 1 ${bottom} A ${terminator} ${radius} 0 0 ${sweep} ${top} Z`;
  }

  const sweep = phase < 0.75 ? 0 : 1;
  return `M ${top} A ${radius} ${radius} 0 0 0 ${bottom} A ${terminator} ${radius} 0 0 ${sweep} ${top} Z`;
}

function flyersFromHits(
  documents: FlyerDocument[] | null | undefined,
): KioskFlyer[] {
  return (documents ?? []).flatMap((document) => {
    const imageUrl = document.imageUrl?.trim();
    const title = document.title?.trim();
    if (!imageUrl || !title) return [];
    if (document.status === "inactive") return [];
    return [
      {
        _id: document._id,
        title,
        category: document.category ?? null,
        imageUrl,
      },
    ];
  });
}

function KioskCard({
  children,
  className,
  label,
  tone = "light",
  onSwipe,
}: {
  children: ReactNode;
  className?: string;
  label: string;
  tone?: "light" | "dark";
  onSwipe?: (direction: 1 | -1) => void;
}) {
  const [pressed, setPressed] = useState(false);
  const startX = useRef<number | null>(null);
  const highlight =
    tone === "dark"
      ? "border-[#D4A373] ring-2 ring-[#D4A373]/40"
      : "border-[var(--disp-accent)] ring-2 ring-[var(--disp-accent)]/25";
  const resting =
    tone === "dark"
      ? "border-[var(--disp-anchor-border)]"
      : "border-[var(--disp-card-border)]";

  return (
    <section
      aria-label={label}
      className={`touch-manipulation border transition-all duration-150 ${
        pressed ? highlight : resting
      } ${className ?? ""}`}
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        setPressed(true);
        startX.current = event.clientX;
        if (!onSwipe) return;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // A synthetic or already-released pointer cannot be captured.
        }
      }}
      onPointerUp={(event) => {
        setPressed(false);
        const origin = startX.current;
        startX.current = null;
        if (!onSwipe || origin == null) return;
        const delta = event.clientX - origin;
        if (delta <= -SWIPE_PX) onSwipe(1);
        else if (delta >= SWIPE_PX) onSwipe(-1);
      }}
      onPointerLeave={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) return;
        setPressed(false);
      }}
      onPointerCancel={() => {
        setPressed(false);
        startX.current = null;
      }}
    >
      {children}
    </section>
  );
}

function KioskCampaignPanel({ campaign }: { campaign: CampaignProgress }) {
  const raised = campaign.raisedAmount || 0;
  const pct =
    campaign.goalAmount > 0
      ? Math.min(100, Math.round((raised / campaign.goalAmount) * 1000) / 10)
      : 0;
  const barWidth = Math.min(100, pct);
  const remaining = Math.max(0, campaign.goalAmount - raised);
  const showBar = campaign.showProgressBar && campaign.goalAmount > 0;

  return (
    <div className="flex shrink-0 flex-nowrap items-center gap-[clamp(0.35rem,0.7vw,0.6rem)] overflow-hidden rounded-2xl border-2 border-amber-400/80 bg-gradient-to-r from-amber-50/90 via-white to-orange-50/60 px-[clamp(0.45rem,0.8vw,0.85rem)] py-[clamp(0.25rem,0.55vh,0.45rem)] text-slate-900 shadow-md [@media(min-height:850px)]:block [@media(min-height:850px)]:px-3 [@media(min-height:850px)]:py-2.5">
      <div className="flex min-w-0 shrink items-center gap-[clamp(0.25rem,0.55vw,0.55rem)] [@media(min-height:850px)]:w-full [@media(min-height:850px)]:gap-1.5">
        <span className="inline-flex shrink-0 animate-pulse items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[clamp(0.5rem,0.7vh,0.65rem)] font-extrabold uppercase tracking-wider text-white shadow-xs [@media(min-height:850px)]:text-[clamp(0.56rem,0.66vw,0.66rem)]">
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
          <span className="[@media(min-height:850px)]:hidden">Urgent</span>
          <span className="hidden [@media(min-height:850px)]:inline">
            Urgent Appeal
          </span>
        </span>
        <p className="min-w-0 truncate text-[clamp(0.62rem,0.88vh,0.8rem)] font-extrabold text-slate-900 [@media(min-height:850px)]:shrink-0 [@media(min-height:850px)]:text-[clamp(0.76rem,0.9vw,0.96rem)]">
          {campaign.title}
        </p>
        {campaign.description ? (
          <p className="ml-auto hidden min-w-0 flex-1 text-right text-[clamp(0.58rem,0.68vw,0.76rem)] font-medium leading-tight text-slate-600 [@media(min-height:850px)]:block">
            {campaign.description}
          </p>
        ) : null}
        {campaign.deadline ? (
          <span
            className={`hidden shrink-0 rounded-full bg-amber-200/70 px-2 py-0.5 text-[clamp(0.56rem,0.68vw,0.68rem)] font-bold text-amber-900 [@media(min-height:850px)]:inline-flex ${campaign.description ? "" : "ml-auto"}`}
          >
            ⏳ {campaign.deadline}
          </span>
        ) : null}
      </div>
      {showBar ? (
        <div className="min-w-0 flex-1 [@media(min-height:850px)]:mt-1.5 [@media(min-height:850px)]:w-full [@media(min-height:910px)]:mt-2">
          <div className="mb-1 hidden items-baseline justify-between gap-x-3 text-[clamp(0.68rem,0.8vw,0.85rem)] font-bold text-slate-900 [@media(min-height:910px)]:flex">
            <p>
              {campaignMoney(raised)} Raised of{" "}
              {campaignMoney(campaign.goalAmount)} ({pct}% Funded)
            </p>
            <p className="text-red-700">
              {campaignMoney(remaining)} Remaining Needed
            </p>
          </div>
          <div className="flex min-w-0 items-center gap-[clamp(0.3rem,0.65vw,0.7rem)] [@media(min-height:850px)]:gap-3">
            <div
              className="h-[clamp(0.3rem,0.55vh,0.45rem)] min-w-[2.5rem] flex-1 overflow-hidden rounded-full bg-slate-200 [@media(min-height:850px)]:h-2 [@media(min-height:910px)]:h-2.5"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(barWidth)}
              aria-label={`${pct}% funded`}
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-red-600"
                style={{ width: `${barWidth}%` }}
              />
            </div>
            <p className="shrink-0 whitespace-nowrap text-[clamp(0.54rem,0.72vh,0.68rem)] font-semibold text-slate-900 [@media(min-height:850px)]:hidden">
              {compactMoney(raised)}/{compactMoney(campaign.goalAmount)} ({pct}
              %) ·{" "}
              <span className="text-red-700">
                {compactMoney(remaining)} left
              </span>
            </p>
            <p className="hidden shrink-0 whitespace-nowrap text-[clamp(0.64rem,0.75vw,0.78rem)] font-bold text-slate-900 [@media(min-height:850px)]:inline [@media(min-height:910px)]:hidden">
              {campaignMoney(raised)} / {campaignMoney(campaign.goalAmount)} (
              {pct}%) ·{" "}
              <span className="text-red-700">
                {campaignMoney(remaining)} left
              </span>
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function compactMoney(amount: number) {
  if (amount >= 1_000_000) {
    const val = amount / 1_000_000;
    return `$${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}M`;
  }
  if (amount >= 1_000) {
    const val = amount / 1_000;
    return `$${val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)}k`;
  }
  return campaignMoney(amount);
}

function campaignMoney(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(amount);
}

function QrTile({
  value,
  label,
  className = "",
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const [markup, setMarkup] = useState("");

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(value, {
      type: "svg",
      margin: 1,
      errorCorrectionLevel: "H",
      color: { dark: "#0F2432", light: "#FFFFFF" },
    })
      .then((svg) => {
        if (!cancelled) setMarkup(svg);
      })
      .catch(() => {
        if (!cancelled) setMarkup("");
      });
    return () => {
      cancelled = true;
    };
  }, [value]);

  return (
    <div className={`min-w-0 ${className}`.trim()}>
      <div
        className="mx-auto block aspect-square w-full max-w-[clamp(72px,min(12vh,14vw),126px)] rounded-xl border border-[var(--disp-qr-pad-border)] bg-[var(--disp-qr-pad)] p-[clamp(0.2rem,0.45vh,0.35rem)] [&_svg]:block [&_svg]:h-full [&_svg]:w-full"
        dangerouslySetInnerHTML={markup ? { __html: markup } : undefined}
        role="img"
        aria-label={label}
      />
      <p className="mt-[clamp(0.15rem,0.4vh,0.35rem)] truncate text-center text-[clamp(0.56rem,0.75vh,0.7rem)] font-bold leading-tight text-[var(--disp-text-secondary)]">
        {label}
      </p>
    </div>
  );
}

export default function KioskDisplay() {
  const [now, setNow] = useState<Date | null>(null);
  const [settings, setSettings] = useState<PrayerSettings | null>(null);
  const [flyers, setFlyers] = useState<KioskFlyer[]>([]);
  const [flyersReady, setFlyersReady] = useState(false);
  const [activeCampaigns, setActiveCampaigns] = useState<ActiveCampaign[]>([]);
  const [campaign, setCampaign] = useState<CampaignProgress | null>(null);
  const [index, setIndex] = useState(0);
  const [opacity, setOpacity] = useState(1);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [lunar, setLunar] = useState<LunarSnapshot | null>(null);
  const [exitOpen, setExitOpen] = useState(false);
  const [exitActivity, setExitActivity] = useState(0);
  const [themeOverride, setThemeOverride] = useState<DisplayThemeMode | null>(
    null,
  );
  const [hideControls, setHideControls] = useState(false);
  const fadeReady = useRef(false);
  const exitTaps = useRef<number[]>([]);
  const brandPoint = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    setThemeOverride(readDisplayThemeOverride());
    const params = new URLSearchParams(window.location.search);
    setHideControls(
      params.get("hideControls")?.trim().toLowerCase() === "true",
    );
  }, []);

  useEffect(() => {
    if (!exitOpen) return;
    const timer = window.setTimeout(() => setExitOpen(false), EXIT_IDLE_MS);
    return () => window.clearTimeout(timer);
  }, [exitOpen, exitActivity]);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const checkScheduledReload = () => {
      const clock = chicagoClock(new Date());
      if (clock.minute !== 0) return;
      if (clock.hour !== 0 && clock.hour !== 12) return;

      const day = new Date().toLocaleDateString("en-CA", {
        timeZone: TIME_ZONE,
      });
      const period = clock.hour === 0 ? "AM" : "PM";
      const key = `kiosk-scheduled-reload:${day}-${period}`;
      try {
        if (sessionStorage.getItem(key) === "1") return;
        sessionStorage.setItem(key, "1");
      } catch {
        // Avoid a reload loop if sessionStorage is unavailable.
        return;
      }
      window.location.reload();
    };

    checkScheduledReload();
    const timer = window.setInterval(checkScheduledReload, RELOAD_CHECK_MS);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let sentinel: WakeLockSentinel | null = null;

    const acquire = async () => {
      if (cancelled || document.visibilityState !== "visible") return;
      if (!("wakeLock" in navigator)) return;
      try {
        sentinel = await navigator.wakeLock.request("screen");
      } catch {
        sentinel = null;
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") void acquire();
    };
    const block = (event: Event) => event.preventDefault();

    void acquire();
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("contextmenu", block);
    document.addEventListener("dragstart", block);

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("contextmenu", block);
      document.removeEventListener("dragstart", block);
      void sentinel?.release().catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const load = () => {
      const client = getSanityClient();
      Promise.all([
        client.fetch<Partial<PrayerSettings> | null>(PRAYER_SETTINGS_QUERY),
        client.fetch<FlyerDocument[] | null>(flyersQuery),
        client.fetch<CampaignDocument[] | null>(ACTIVE_CAMPAIGNS_QUERY),
      ])
        .then(([settingsDoc, flyerDocs, campaignDocs]) => {
          if (cancelled) return;
          setSettings(resolvePrayerSettings(settingsDoc));
          setFlyers(flyersFromHits(flyerDocs));
          const resolvedList = resolveActiveCampaigns(campaignDocs);
          setActiveCampaigns(resolvedList);
          const featured = resolvedList.find((item) => item.isFeatured);
          setCampaign(featured ? toCampaignProgress(featured) : null);
          setFlyersReady(true);
        })
        .catch(() => {
          if (cancelled) return;
          setSettings((current) => current ?? resolvePrayerSettings(null));
          setFlyersReady(true);
        });
    };

    load();
    const timer = window.setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    setIndex((current) =>
      flyers.length === 0 ? 0 : Math.min(current, flyers.length - 1),
    );
  }, [flyers]);

  useEffect(() => {
    if (flyers.length < 2) return;
    const timer = window.setTimeout(() => {
      setIndex((current) => (current + 1) % flyers.length);
      setStartedAt(Date.now());
    }, SLIDE_MS);
    return () => window.clearTimeout(timer);
  }, [flyers.length, index, startedAt]);

  useEffect(() => {
    if (!fadeReady.current) {
      fadeReady.current = true;
      return;
    }
    setOpacity(0);
    const timer = window.setTimeout(() => setOpacity(1), 40);
    return () => window.clearTimeout(timer);
  }, [index]);

  useEffect(() => {
    if (flyers.length < 2) return;
    const next = flyers[(index + 1) % flyers.length];
    if (!next) return;
    const image = new Image();
    image.src = next.imageUrl;
  }, [flyers, index]);

  useEffect(() => {
    if (!now) return;
    const key = now.toLocaleDateString("en-CA", { timeZone: TIME_ZONE });
    setLunar((current) => {
      if (current?.key === key) return current;
      const hijriDate = hijriFromDate(now);
      const moon = moonSummary(now);
      return {
        key,
        hijri: hijriLabel(hijriDate),
        phaseName: moon.phaseName,
        illuminationPercent: moon.illuminationPercent,
        ageDays: moon.ageDays,
        phaseAngle: MoonPhase(now),
        expectation: monthExpectation(hijriDate.year, hijriDate.month),
        upcoming: nextNotable(now),
      };
    });
  }, [now]);

  const noteBrandTap = (event: React.PointerEvent<HTMLDivElement>) => {
    const origin = brandPoint.current;
    brandPoint.current = null;
    if (!origin || exitOpen) return;
    const moved = Math.hypot(
      event.clientX - origin.x,
      event.clientY - origin.y,
    );
    if (moved > 24) return;
    const nowMs = Date.now();
    const recent = exitTaps.current.filter(
      (stamp) => nowMs - stamp < EXIT_WINDOW_MS,
    );
    recent.push(nowMs);
    exitTaps.current = recent;
    if (recent.length < EXIT_TAPS) return;
    exitTaps.current = [];
    setExitActivity((value) => value + 1);
    setExitOpen(true);
  };

  const swipe = (direction: 1 | -1) => {
    if (flyers.length < 2) return;
    setIndex(
      (current) => (current + direction + flyers.length) % flyers.length,
    );
    setStartedAt(Date.now());
  };

  const schedule = settings ?? resolvePrayerSettings(null);
  const activeFlyer = flyers[index] ?? null;

  const kioskQrTiles = useMemo(() => {
    const tiles: { key: string; value: string; label: string }[] = [
      { key: "zeffy-ops", value: GENERAL_ZEFFY_URL, label: "Zeffy • Ops" },
    ];
    const seen = new Set([normalizeUrl(GENERAL_ZEFFY_URL)]);
    const kioskCampaigns = activeCampaigns.filter((item) => item.showOnKiosk);

    for (const item of kioskCampaigns) {
      if (item.platform.key !== "zeffy") continue;
      const urlKey = normalizeUrl(item.donationUrl);
      if (seen.has(urlKey)) continue;
      seen.add(urlKey);
      tiles.push({
        key: item._id,
        value: item.donationUrl,
        label: item.shortLabel ? `Zeffy • ${item.shortLabel}` : "Zeffy",
      });
    }

    tiles.push({ key: "donorbox", value: DONORBOX_URL, label: "Donorbox" });

    const otherGroups = groupCampaignsByPlatform(
      kioskCampaigns.filter((item) => item.platform.key !== "zeffy"),
    );
    for (const group of otherGroups) {
      for (const item of group.campaigns) {
        const urlKey = normalizeUrl(item.donationUrl);
        if (seen.has(urlKey)) continue;
        seen.add(urlKey);
        tiles.push({
          key: item._id,
          value: item.donationUrl,
          label: item.shortLabel
            ? `${group.platform.title} • ${item.shortLabel}`
            : group.platform.title,
        });
      }
    }

    return tiles;
  }, [activeCampaigns]);

  const qrGridClass =
    kioskQrTiles.length <= 2
      ? "grid-cols-2"
      : kioskQrTiles.length <= 6
        ? "grid-cols-3"
        : "grid-cols-4";

  let board: {
    rows: {
      name: string;
      adhan: string;
      iqamah: string;
      detail: string;
      active: boolean;
    }[];
    shifts: { shift: string; lecture: string; salah: string }[];
    taraweeh: { time: string; note?: string } | null;
    activeJumuahShift: 1 | 2 | null;
    nextName: string;
    nextIqamah: string;
    countdown: string;
    dateLabel: string;
  } | null = null;
  let themeMode: DisplayThemeMode = themeOverride ?? "day";

  if (now) {
    const date = melissaCalendarDate(now);
    const times = new AdhanPrayerTimes(
      coordinates,
      date,
      CalculationMethod.Karachi(),
    );
    const times15 = new AdhanPrayerTimes(
      coordinates,
      date,
      CalculationMethod.NorthAmerica(),
    );
    const paramsHanafi = CalculationMethod.Karachi();
    paramsHanafi.madhab = Madhab.Hanafi;
    const timesHanafi = new AdhanPrayerTimes(coordinates, date, paramsHanafi);
    const tomorrow = new Date(
      date.getFullYear(),
      date.getMonth(),
      date.getDate() + 1,
      12,
      0,
      0,
    );
    const nextFajr = new AdhanPrayerTimes(
      coordinates,
      tomorrow,
      CalculationMethod.Karachi(),
    ).fajr;
    const windows = prayerWindows(times, timesHanafi, nextFajr);
    themeMode =
      themeOverride ?? getDisplayThemeMode(now, times.sunrise, times.maghrib);
    const { activePrayer, activeJumuahShift } = getActiveSalah({
      now,
      coordinates,
      today: date,
      timesKarachi: times,
      times15,
      timesHanafi,
      nextFajr,
      timeZone: TIME_ZONE,
      jumuahSecondStartLabel:
        schedule.jumuahSecondLecture.trim() ||
        schedule.jumuahSecondSalah.trim(),
    });
    const sunset = times.maghrib;
    const maghribDisplay = resolvePrayerOffset(schedule.maghrib, sunset);
    const maghribAt = clockInstant(maghribDisplay.time, sunset) ?? sunset;
    const ishaDisplay = resolvePrayerOffset(
      schedule.isha,
      offsetBase(schedule.isha, sunset, maghribAt, times.isha),
    );
    const ishaAt = clockInstant(ishaDisplay.time, sunset) ?? times.isha;
    const taraweehDisplay =
      shouldShowTaraweeh(now) && schedule.taraweeh.trim()
        ? resolvePrayerOffset(
            schedule.taraweeh,
            offsetBase(schedule.taraweeh, sunset, maghribAt, ishaAt),
          )
        : { time: "" };
    const rows = resolveIqamahRows({
      sunset,
      ishaAdhan: times.isha,
      fajr: schedule.fajr,
      dhuhr: schedule.dhuhr,
      asr: schedule.asr,
      maghrib: schedule.maghrib,
      isha: schedule.isha,
      taraweeh: schedule.taraweeh,
    }).map((row) => {
      let iqamah = row.iqamah;
      if (row.name === "Maghrib" && maghribDisplay.time)
        iqamah = maghribDisplay.time;
      if (row.name === "Isha" && ishaDisplay.time) iqamah = ishaDisplay.time;
      if (row.name === "Taraweeh" && taraweehDisplay.time)
        iqamah = taraweehDisplay.time;
      return {
        name: row.name,
        adhan: adhanNote(row.name, times, times15, timesHanafi),
        detail:
          row.name === "Fajr"
            ? `Sunrise ${windows.sunrise}`
            : (windows.until[row.name] ?? ""),
        iqamah,
        sortKey: row.sortKey,
        minutes: row.minutes,
      };
    });
    const dailyRows = rows.filter((row) => row.name !== "Taraweeh");
    const nowMinutes = chicagoMinutes(now);
    const upcoming = dailyRows.find((row) => row.sortKey > nowMinutes);
    const nextPrayer = upcoming ?? dailyRows[0];
    const target = upcoming ? nextPrayer.sortKey : nextPrayer.minutes + 24 * 60;
    const taraweehTime = taraweehDisplay.time.trim();
    board = {
      rows: dailyRows.map(({ name, adhan, iqamah, detail }) => ({
        name,
        adhan,
        iqamah,
        detail,
        active: name === activePrayer,
      })),
      shifts: [
        {
          shift: "1st Jumu'ah",
          lecture: schedule.jumuahFirstLecture,
          salah: schedule.jumuahFirstSalah,
        },
        {
          shift: "2nd Jumu'ah",
          lecture: schedule.jumuahSecondLecture,
          salah: schedule.jumuahSecondSalah,
        },
      ],
      taraweeh: taraweehTime
        ? { time: taraweehTime, note: taraweehDisplay.note }
        : null,
      activeJumuahShift,
      nextName: nextPrayer?.name ?? "Fajr",
      nextIqamah: nextPrayer?.iqamah ?? "",
      countdown: countdownClock(now, target),
      dateLabel: now.toLocaleDateString("en-US", {
        timeZone: TIME_ZONE,
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
    };
  }

  return (
    <div
      data-display-theme={themeMode}
      className="display-theme-surface flex h-screen w-screen select-none flex-col overflow-hidden bg-[var(--disp-bg)] font-sans text-[var(--disp-text)] antialiased"
      onContextMenu={(event) => event.preventDefault()}
      onDragStart={(event) => event.preventDefault()}
      style={{
        ...displayThemeVars(themeMode),
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
      }}
    >
      <div className="grid min-h-0 flex-1 grid-cols-[40fr_60fr] grid-rows-[minmax(0,1fr)] gap-[clamp(0.65rem,1.2vw,1.25rem)] px-[clamp(0.65rem,1.2vw,1.25rem)] pb-[clamp(0.35rem,0.6vh,0.55rem)] pt-[clamp(0.65rem,1.2vw,1.25rem)]">
        <div className="flex h-full min-h-0 flex-col gap-[clamp(0.45rem,0.9vh,0.75rem)]">
          <KioskCard
            label="Prayer and Jumu'ah schedule"
            tone="dark"
            className="rounded-3xl border border-brand-gold bg-[var(--disp-anchor)] p-[clamp(0.65rem,1.1vh,1rem)] text-white shadow-lg"
          >
            <div className="rounded-2xl border border-[var(--disp-anchor-border)] bg-[var(--disp-anchor-soft)] px-3.5 py-[clamp(0.4rem,0.8vh,0.7rem)]">
              <div className="flex min-w-0 items-baseline justify-between gap-3">
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                  <p className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#D4A373]">
                    Next Prayer
                  </p>
                  <p className="text-[clamp(1rem,1.3vw,1.5rem)] font-extrabold tabular-nums leading-none text-white">
                    {board?.nextName ?? "Loading today's prayers…"}
                  </p>
                  {board ? (
                    <p className="text-[clamp(1rem,1.3vw,1.5rem)] font-extrabold tabular-nums leading-none text-[#D4A373]">
                      {board.countdown}
                    </p>
                  ) : null}
                </div>
                {board ? (
                  <p className="shrink-0 text-[clamp(1rem,1.3vw,1.5rem)] font-extrabold tabular-nums leading-none text-white">
                    Iqamah {board.nextIqamah}
                  </p>
                ) : null}
              </div>
            </div>
            {schedule.specialAnnouncement ? (
              <p className="mt-2 line-clamp-2 rounded-xl border border-[#D4A373]/40 bg-[#D4A373]/15 px-3 py-1.5 text-sm font-semibold text-[#D4A373]">
                {schedule.specialAnnouncement}
              </p>
            ) : null}
            <p className="mb-0.5 mt-2 text-center text-[11px] font-bold uppercase tracking-wider text-slate-300 [@media(max-height:760px)]:mt-1 [@media(max-height:760px)]:text-[9px]">
              Today&apos;s Prayer &amp; Iqamah
            </p>
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,0.9fr)] border-b border-white/10 px-2.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">
              <span className="py-1 text-left">Prayer</span>
              <span className="py-1 text-left">Adhan</span>
              <span className="py-1 text-left">Until</span>
              <span className="py-1 text-right">Iqamah</span>
            </div>
            {(board?.rows ?? []).map((row) => {
              const active = row.active;
              return (
                <div
                  key={row.name}
                  className={`my-0 grid grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1.2fr)_minmax(0,0.9fr)] items-center border-b border-slate-800/80 px-2.5 py-[clamp(0.2rem,0.55vh,0.5rem)] ${active ? "rounded-lg bg-slate-800/70" : ""}`}
                >
                  <span
                    className={`text-[clamp(0.875rem,1.05vw,1.15rem)] font-bold ${active ? "text-[#D4A373]" : "text-white"}`}
                  >
                    {row.name}
                  </span>
                  <span className="text-[clamp(0.75rem,0.9vw,0.95rem)] font-medium leading-tight text-slate-300">
                    {row.adhan.split(" | ").map((part) => (
                      <span key={part} className="block whitespace-nowrap">
                        {part}
                      </span>
                    ))}
                  </span>
                  <span className="whitespace-nowrap text-[clamp(0.65rem,0.75vw,0.8rem)] leading-tight text-slate-400">
                    {row.detail}
                  </span>
                  <span className="text-right text-[clamp(0.875rem,1.05vw,1.15rem)] font-bold tabular-nums text-white">
                    {row.iqamah}
                  </span>
                </div>
              );
            })}
            <div className="mt-2 flex flex-col gap-1.5">
              {(board?.shifts ?? []).map((shift, idx) => {
                const active = board?.activeJumuahShift === idx + 1;
                return (
                  <div
                    key={shift.shift}
                    className={`flex items-center justify-between gap-3 rounded-2xl border border-slate-800/80 px-3 py-[clamp(0.25rem,0.55vh,0.5rem)] transition-colors duration-200 ${
                      active ? "bg-slate-800/70" : "bg-slate-900/80"
                    }`}
                  >
                    <p
                      className={`whitespace-nowrap text-[11px] font-bold uppercase tracking-wider ${
                        active ? "text-[#D4A373]" : "text-slate-300"
                      }`}
                    >
                      {shift.shift}
                    </p>
                    <p className="whitespace-nowrap text-[clamp(0.75rem,0.9vw,0.95rem)] font-bold text-white">
                      Lecture: {shift.lecture}
                    </p>
                    <p className="whitespace-nowrap text-[clamp(0.75rem,0.9vw,0.95rem)] font-semibold text-slate-300">
                      Salah: {shift.salah}
                    </p>
                  </div>
                );
              })}
              {board?.taraweeh ? (
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/80 px-3 py-[clamp(0.25rem,0.55vh,0.5rem)]">
                  <p className="whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-[#D4A373]">
                    Taraweeh
                  </p>
                  <p className="truncate text-[clamp(0.7rem,0.8vw,0.85rem)] font-medium text-slate-300">
                    {board.taraweeh.note
                      ? `After Isha · ${board.taraweeh.note}`
                      : "After Isha"}
                  </p>
                  <p className="whitespace-nowrap text-[clamp(0.75rem,0.9vw,0.95rem)] font-bold tabular-nums text-white">
                    {board.taraweeh.time}
                  </p>
                </div>
              ) : null}
            </div>
          </KioskCard>

          <KioskCard
            label="Ways to give"
            className="display-theme-surface flex min-h-0 grow flex-col rounded-2xl bg-[var(--disp-card)] p-[clamp(0.55rem,1.2vh,1.15rem)] shadow-sm"
          >
            <p className="text-[clamp(0.62rem,0.85vh,0.75rem)] font-bold uppercase tracking-wider text-[var(--disp-accent-text)]">
              Ways to Give
            </p>
            <div className="mt-[clamp(0.35rem,0.9vh,0.75rem)] flex min-h-0 flex-1 flex-col justify-between gap-[clamp(0.35rem,1vh,0.85rem)]">
              <div className="flex min-h-0 flex-1 flex-col justify-center gap-[clamp(0.4rem,1.1vh,0.9rem)]">
                <div
                  className={`grid min-w-0 ${qrGridClass} items-end gap-[clamp(0.4rem,1vw,0.85rem)] gap-y-[clamp(0.35rem,0.9vh,0.7rem)]`}
                >
                  {kioskQrTiles.map((tile) => (
                    <QrTile
                      key={tile.key}
                      value={tile.value}
                      label={tile.label}
                    />
                  ))}
                </div>
                <div className="flex min-w-0 items-stretch gap-[clamp(0.4rem,1vw,0.75rem)]">
                  <p className="shrink-0 self-center text-[clamp(0.56rem,0.75vh,0.7rem)] font-bold uppercase tracking-wider text-[var(--disp-accent-text)]">
                    Zelle
                  </p>
                  {ZELLE_CARDS.map((card) => (
                    <div
                      key={card.email}
                      className="display-theme-surface min-w-0 flex-1 rounded-xl border border-[var(--disp-subcard-border)] bg-[var(--disp-subcard)] px-[clamp(0.45rem,0.9vw,0.75rem)] py-[clamp(0.25rem,0.7vh,0.5rem)]"
                    >
                      <p className="text-[clamp(0.5rem,0.7vh,0.65rem)] font-bold uppercase tracking-wider text-[var(--disp-accent-text)]">
                        {card.label}
                      </p>
                      <p className="mt-[clamp(0.1rem,0.3vh,0.25rem)] break-words text-[clamp(0.62rem,0.8vw,0.8rem)] font-bold leading-snug text-[var(--disp-text)]">
                        {card.email}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </KioskCard>
        </div>

        <div className="flex h-full min-h-0 flex-col gap-[clamp(0.45rem,0.9vh,0.75rem)]">
          <KioskCard
            label="Clock and date"
            className="display-theme-surface shrink-0 rounded-3xl border border-brand-gold bg-[var(--disp-card)] px-5 py-[clamp(0.6rem,1.1vh,1rem)] shadow-sm"
          >
            <div className="flex items-center justify-between gap-4">
              <div
                className="flex min-w-0 items-center gap-3"
                onPointerDown={(event) => {
                  brandPoint.current = { x: event.clientX, y: event.clientY };
                }}
                onPointerUp={noteBrandTap}
                onPointerCancel={() => {
                  brandPoint.current = null;
                }}
              >
                <img
                  src="/images/logo.png"
                  alt=""
                  draggable={false}
                  className="h-[clamp(2.5rem,4.8vh,3.75rem)] w-auto"
                />
                <div className="min-w-0">
                  <p className="truncate font-heading text-[clamp(0.95rem,1.15vw,1.25rem)] font-extrabold tracking-tight text-[var(--disp-text)]">
                    Imaan Masjid
                  </p>
                  <p className="text-[clamp(0.7rem,0.8vw,0.85rem)] font-medium text-[var(--disp-text-secondary)]">
                    Melissa, TX
                  </p>
                </div>
              </div>
              <div className="min-w-0 text-center">
                <p className="text-[clamp(0.7rem,0.85vw,0.9rem)] font-bold text-[var(--disp-text)]">
                  {board?.dateLabel ?? "Loading the date…"}
                </p>
                <p className="mt-0.5 text-[clamp(0.7rem,0.85vw,0.9rem)] font-bold text-[var(--disp-text)]">
                  {lunar?.hijri ?? "Loading the Hijri date…"}
                </p>
              </div>
              <p className="shrink-0 font-heading text-[clamp(1.75rem,2.4vw,2.75rem)] font-extrabold tabular-nums leading-none text-[var(--disp-text)]">
                {now ? formatClock(now) : "--:--:-- --"}
              </p>
            </div>
            {lunar?.upcoming ? (
              <div className="mt-[clamp(0.35rem,0.7vh,0.6rem)] flex min-w-0 items-center justify-between gap-2 border-t border-[var(--disp-card-border)] pt-[clamp(0.3rem,0.6vh,0.5rem)]">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="shrink-0 rounded-full bg-[var(--disp-accent-soft)] px-2 py-0.5 text-[clamp(0.55rem,0.7vh,0.65rem)] font-bold uppercase tracking-wider text-[var(--disp-accent-text)]">
                    {lunar.upcoming.when}
                  </span>
                  <p className="min-w-0 truncate text-[clamp(0.68rem,0.85vw,0.85rem)] font-bold text-[var(--disp-text)]">
                    {lunar.upcoming.label}
                  </p>
                  <span className="shrink-0 rounded-full bg-[var(--disp-deadline-bg)] px-2 py-0.5 text-[clamp(0.55rem,0.7vh,0.65rem)] font-semibold text-[var(--disp-deadline-text)]">
                    {lunar.upcoming.ruling}
                  </span>
                </div>
                <p className="shrink-0 whitespace-nowrap text-[clamp(0.65rem,0.8vw,0.8rem)] font-semibold text-[var(--disp-text-secondary)]">
                  {lunar.upcoming.hijriLabel} · {lunar.upcoming.gregorianLabel}
                </p>
              </div>
            ) : null}
          </KioskCard>

          <KioskCard
            label="Tonight's Hilāl"
            tone="dark"
            className="flex shrink-0 items-center gap-4 rounded-3xl border border-brand-gold bg-[var(--disp-anchor)] px-4 py-[clamp(0.45rem,0.8vh,0.75rem)] text-white shadow-md"
          >
            <div className="flex shrink-0 flex-col items-center">
              <svg
                viewBox="0 0 40 40"
                className="h-[clamp(2.25rem,4.5vh,3.25rem)] w-[clamp(2.25rem,4.5vh,3.25rem)]"
                aria-hidden="true"
              >
                <circle cx="20" cy="20" r="16" className="fill-brand-teal" />
                <path
                  d={moonLitPath(lunar?.phaseAngle ?? 0)}
                  className="fill-brand-gold"
                />
                <circle
                  cx="20"
                  cy="20"
                  r="16"
                  fill="none"
                  className="stroke-brand-gold"
                  strokeWidth="1"
                />
              </svg>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#D4A373]">
                Tonight&apos;s Hilāl
              </p>
              <div className="mt-0.5 flex min-w-0 items-center gap-3">
                <p className="min-w-0 flex-1 truncate font-heading text-[clamp(0.9rem,1.05vw,1.15rem)] font-extrabold text-white">
                  {lunar ? (
                    <>
                      {lunar.phaseName}
                      <span className="font-sans text-[clamp(0.7rem,0.85vw,0.875rem)] font-semibold text-slate-300">
                        {" "}
                        · {lunar.illuminationPercent}% illuminated · Moon age{" "}
                        {lunar.ageDays}d
                      </span>
                    </>
                  ) : (
                    "Reading the moon…"
                  )}
                </p>
                {lunar?.expectation ? (
                  <span className="max-w-[42%] shrink-0 truncate rounded-full border border-[#D4A373]/35 bg-[#D4A373]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#D4A373]">
                    {lunar.expectation}
                  </span>
                ) : null}
              </div>
            </div>
          </KioskCard>

          {campaign ? <KioskCampaignPanel campaign={campaign} /> : null}

          <div className="flex min-h-0 flex-1 flex-col">
            <FlyerStage
              flyer={activeFlyer}
              count={flyers.length}
              index={index}
              opacity={opacity}
              ready={flyersReady}
              startedAt={startedAt}
              onSwipe={swipe}
              hideControls={hideControls}
            />
          </div>
        </div>
      </div>
      <footer className="display-theme-surface flex shrink-0 items-center justify-between gap-4 border-t border-[var(--disp-card-border)] bg-[var(--disp-footer-bg)] px-[clamp(0.75rem,1.2vw,1.25rem)] py-[clamp(0.25rem,0.5vh,0.45rem)] text-[clamp(0.62rem,0.78vw,0.8rem)] font-semibold text-[var(--disp-text-secondary)]">
        <p className="truncate">
          Imaan Masjid · 1010 Milrany Ln, Melissa, TX 75454
        </p>
        <p className="shrink-0 whitespace-nowrap text-[var(--disp-text)]">
          Contact:{" "}
          <span className="font-bold text-[var(--disp-accent-text)]">
            info@imaanmasjid.org
          </span>{" "}
          · imaanmasjid.org
        </p>
      </footer>
      {exitOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--disp-backdrop)] p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Admin exit"
          onPointerDown={() => setExitActivity((value) => value + 1)}
        >
          <div className="w-full max-w-xs rounded-3xl border border-brand-gold bg-[var(--disp-card)] p-5 shadow-lg">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--disp-accent-text)]">
              Admin
            </p>
            <p className="mt-1 font-heading text-lg font-extrabold text-[var(--disp-text)]">
              Leave the kiosk?
            </p>
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                className="rounded-xl bg-[var(--disp-cta-bg)] px-4 py-3 text-sm font-bold text-[var(--disp-cta-text)]"
                onClick={() => {
                  window.location.href = "/";
                }}
              >
                Open Main Website (/)
              </button>
              <button
                type="button"
                className="rounded-xl border border-[var(--disp-subcard-border)] bg-[var(--disp-subcard)] px-4 py-3 text-sm font-bold text-[var(--disp-text)]"
                onClick={() => {
                  window.location.href = "/admin";
                }}
              >
                Open Sanity CMS (/admin)
              </button>
              <button
                type="button"
                className="rounded-xl px-4 py-3 text-sm font-semibold text-[var(--disp-text-secondary)]"
                onClick={() => setExitOpen(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function FlyerStage({
  flyer,
  count,
  index,
  opacity,
  ready,
  startedAt,
  onSwipe,
  hideControls = false,
}: {
  flyer: KioskFlyer | null;
  count: number;
  index: number;
  opacity: number;
  ready: boolean;
  startedAt: number;
  onSwipe: (direction: 1 | -1) => void;
  hideControls?: boolean;
}) {
  if (!ready) {
    return (
      <KioskCard
        label="Community flyers"
        className="display-theme-surface relative flex h-full min-h-0 flex-col justify-center overflow-hidden rounded-3xl border border-brand-gold bg-[var(--disp-card)] p-5 shadow-sm"
      >
        <p className="text-center text-lg font-semibold text-[var(--disp-text-secondary)]">
          Loading community flyers…
        </p>
      </KioskCard>
    );
  }

  if (!flyer) {
    return (
      <KioskCard
        label="Community flyers"
        className="display-theme-surface relative flex h-full min-h-0 flex-col justify-between overflow-hidden rounded-3xl border border-brand-gold bg-[var(--disp-card)] p-5 shadow-sm"
      >
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--disp-accent-text)]">
            Imaan Masjid · Melissa, TX
          </p>
          <p className="mt-6 font-heading text-5xl font-extrabold tracking-tight text-[var(--disp-text)]">
            Assalamu Alaikum
          </p>
          <p className="mt-3 max-w-2xl text-2xl leading-snug text-[var(--disp-text-secondary)]">
            Welcome. Please make yourselves at home in the house of Allah.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[
            ["Silence phones", "Quiet them before you enter the musalla."],
            ["Shoes on the racks", "Leave the walkways and rows clear."],
            ["Low voices", "Keep conversation soft inside the prayer hall."],
            ["Fill the rows", "Come forward and close the gaps."],
          ].map(([title, detail]) => (
            <div
              key={title}
              className="rounded-2xl border border-[var(--disp-subcard-border)] bg-[var(--disp-subcard)] px-4 py-3"
            >
              <p className="text-base font-bold text-[var(--disp-text)]">
                {title}
              </p>
              <p className="mt-1 text-sm leading-5 text-[var(--disp-text-secondary)]">
                {detail}
              </p>
            </div>
          ))}
        </div>
        <div className="rounded-2xl border border-[var(--disp-callout-border)] bg-[var(--disp-callout-bg)] px-5 py-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--disp-callout-kicker)]">
            Sadaqah Jariyah
          </p>
          <p className="mt-2 max-w-3xl text-xl leading-snug text-[var(--disp-callout-text)]">
            A gift toward this masjid keeps benefiting the community after you
            leave. Scan a code on the left to give.
          </p>
        </div>
      </KioskCard>
    );
  }

  return (
    <KioskCard
      label="Community flyers"
      onSwipe={onSwipe}
      className="display-theme-surface relative flex h-full min-h-0 flex-col justify-between overflow-hidden rounded-3xl border border-brand-gold bg-[var(--disp-card)] p-[clamp(0.75rem,1.2vh,1.25rem)] shadow-sm"
    >
      <div className="mb-2 flex min-w-0 items-center gap-3">
        <p className="min-w-0 flex-1 truncate font-heading text-[clamp(1rem,1.3vw,1.25rem)] font-extrabold tracking-tight text-[var(--disp-text)]">
          {flyer.title}
        </p>
        <p className="shrink-0 rounded-full border border-[var(--disp-pill-border)] bg-[var(--disp-pill-bg)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--disp-pill-text)]">
          {categoryLabel(flyer.category)}
        </p>
        <p className="shrink-0 rounded-full bg-[var(--disp-pill-bg)] px-3 py-1 text-xs font-bold tabular-nums text-[var(--disp-text-secondary)]">
          {index + 1} / {count}
        </p>
      </div>
      <div className="display-theme-surface relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-2xl border border-[var(--disp-flyer-frame-border)] bg-[var(--disp-flyer-frame-bg)] p-2">
        <img
          src={flyer.imageUrl}
          alt={flyer.title}
          draggable={false}
          className="h-full max-h-full min-h-0 w-full rounded-xl object-contain transition-opacity duration-500"
          style={{ opacity }}
        />
        {count > 1 && !hideControls ? (
          <>
            <FlyerEdgeControl
              label="Previous flyer"
              side="left"
              onStep={() => onSwipe(-1)}
            />
            <FlyerEdgeControl
              label="Next flyer"
              side="right"
              onStep={() => onSwipe(1)}
            />
          </>
        ) : null}
      </div>
      <div className="mt-2 flex min-w-0 items-center gap-3">
        <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-[var(--disp-progress-track)]">
          <div
            key={startedAt}
            className="smartboard-progress h-full w-full bg-[var(--disp-accent)]"
            style={{
              animationDuration: count > 1 ? `${SLIDE_MS}ms` : "0ms",
              transform: count > 1 ? undefined : "scaleX(1)",
            }}
          />
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
          {Array.from({ length: count }, (_, dot) => (
            <span
              key={dot}
              className={
                dot === index
                  ? "h-1.5 w-4 rounded-full bg-[var(--disp-accent)]"
                  : "h-1.5 w-1.5 rounded-full bg-[var(--disp-progress-track)]"
              }
            />
          ))}
        </div>
      </div>
    </KioskCard>
  );
}

function stopCardSwipe(event: SyntheticEvent) {
  event.stopPropagation();
}

function FlyerEdgeControl({
  label,
  side,
  onStep,
}: {
  label: string;
  side: "left" | "right";
  onStep: () => void;
}) {
  const left = side === "left";
  return (
    <button
      type="button"
      aria-label={label}
      className={`absolute inset-y-0 z-10 flex w-[14%] touch-manipulation items-center ${
        left
          ? "left-0 justify-start bg-gradient-to-r from-slate-900/12 to-transparent pl-2"
          : "right-0 justify-end bg-gradient-to-l from-slate-900/12 to-transparent pr-2"
      } opacity-45 transition hover:opacity-80 active:opacity-95`}
      onPointerDown={stopCardSwipe}
      onPointerUp={stopCardSwipe}
      onClick={(event) => {
        stopCardSwipe(event);
        onStep();
      }}
    >
      <span
        aria-hidden="true"
        className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--disp-edge-bg)] text-4xl font-light leading-none text-[var(--disp-edge-text)] shadow-sm"
      >
        {left ? "‹" : "›"}
      </span>
    </button>
  );
}
