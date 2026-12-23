import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  FIXED_POLICY,
  computeLoanClosure,
  money,
  type CurrentMonthMode,
  type NRRow,
  type PenaltyTier,
  type RoundingMode,
} from "./loanEngine";

type Tab = "home" | "closure" | "nr" | "statement" | "more";
type Theme = "aura" | "midnight";
type NRIntervalDraft = {
  id: string;
  fromDate: string;
  toDate: string;
};

const nextMonthStart = (value: string): string => {
  const [year, month] = value.split("-").map(Number);
  const next = new Date(year, month, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(
    2,
    "0"
  )}-01`;
};
type IconName =
  | "home"
  | "calculator"
  | "calendar"
  | "file"
  | "grid"
  | "bell"
  | "arrow"
  | "check"
  | "copy"
  | "refresh"
  | "chevron"
  | "wallet"
  | "shield"
  | "spark"
  | "clock"
  | "alert"
  | "info"
  | "settings"
  | "plus";

const KovaMark = ({ className = "h-5 w-5" }: { className?: string }) => {
  const uid = useId().replace(/:/g, "");
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-kova`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#67E8F9" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      <g fill={`url(#${uid}-kova)`}>
        <path d="M18 10h16v30H18z" />
        <path d="M18 58h16v32H18z" />
        <path d="M34 48c12-12 26-22 44-28l6 16c-16 6-28 16-38 28z" />
        <path d="M34 54c10 14 24 24 44 28l-6 16C52 92 38 82 34 66z" />
      </g>
    </svg>
  );
};

const SplashScreen = ({ fading }: { fading: boolean }) => (
  <div
    className={`fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#050A14] transition-opacity duration-500 ${
      fading ? "opacity-0" : "opacity-100"
    }`}
  >
    <div className="absolute -top-32 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-blue-600/25 blur-3xl" />
    <div className="absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl" />
    <div className="absolute inset-0 opacity-50 [background-image:radial-gradient(circle_at_50%_38%,rgba(59,130,246,0.16),transparent_56%)]" />

    <div className="splash-logo relative flex flex-col items-center">
      <div className="relative flex h-60 w-60 items-center justify-center rounded-[2.4rem] bg-white p-2 shadow-[0_45px_130px_-35px_rgba(37,99,235,0.65)] ring-1 ring-white/25">
        <img
          src="./fibe-logo.svg"
          alt="Fibe Loan Management"
          className="fibe-logo-img h-full w-full object-contain"
        />
        <span className="fibe-slash" />
        <span className="fibe-slash fibe-slash-2" />
        <span className="absolute inset-0 rounded-[2.4rem] ring-1 ring-inset ring-black/5" />
        <span className="splash-orbit absolute -inset-4 rounded-[2.8rem] border border-cyan-400/20" />
      </div>

      <div className="mt-7 flex items-center gap-2 text-[9px] font-semibold tracking-[0.42em] text-slate-400">
        <span className="h-px w-6 bg-emerald-400/70" />
        FIBE TECHNOLOGIES
        <span className="h-px w-6 bg-blue-400/70" />
      </div>

      <div className="mt-8 h-1 w-44 overflow-hidden rounded-full bg-white/10">
        <div className="splash-bar h-full rounded-full bg-gradient-to-r from-blue-400 via-cyan-300 to-emerald-400" />
      </div>
    </div>

    <div className="absolute bottom-10 flex flex-col items-center gap-2">
      <div className="flex items-center gap-2 text-[10px] text-slate-500">
        <KovaMark className="h-4 w-4" />
        <span>
          Powered by{" "}
          <span className="font-semibold tracking-wide text-slate-300">
            Kova Studios
          </span>
        </span>
      </div>
      <p className="text-[9px] text-slate-600">Society banking, reimagined.</p>
    </div>
  </div>
);

const Icon = ({
  name,
  className = "h-5 w-5",
}: {
  name: IconName;
  className?: string;
}) => {
  const common = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" {...common}>
      {name === "home" && (
        <>
          <path d="M3 10.5 12 3l9 7.5" />
          <path d="M5 9.5V21h14V9.5" />
          <path d="M9.5 21v-6h5v6" />
        </>
      )}
      {name === "calculator" && (
        <>
          <rect x="4" y="2.5" width="16" height="19" rx="3" />
          <path d="M8 7h8M8 11h2M12 11h2M16 11h.01M8 15h2M12 15h2M16 15h.01M8 19h2M12 19h2M16 19h.01" />
        </>
      )}
      {name === "calendar" && (
        <>
          <rect x="3" y="5" width="18" height="16" rx="3" />
          <path d="M8 3v4M16 3v4M3 10h18M8 14h2M12 14h2M16 14h.01M8 18h2M12 18h2" />
        </>
      )}
      {name === "file" && (
        <>
          <path d="M14 2.5H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8.5Z" />
          <path d="M14 2.5v6h6M8 13h8M8 17h6" />
        </>
      )}
      {name === "grid" && (
        <>
          <rect x="3" y="3" width="7" height="7" rx="2" />
          <rect x="14" y="3" width="7" height="7" rx="2" />
          <rect x="3" y="14" width="7" height="7" rx="2" />
          <rect x="14" y="14" width="7" height="7" rx="2" />
        </>
      )}
      {name === "bell" && (
        <>
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
          <path d="M10 21h4" />
        </>
      )}
      {name === "arrow" && (
        <>
          <path d="M5 12h14M13 6l6 6-6 6" />
        </>
      )}
      {name === "check" && <path d="m5 12 4 4L19 6" />}
      {name === "copy" && (
        <>
          <rect x="8" y="8" width="12" height="12" rx="2" />
          <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
        </>
      )}
      {name === "refresh" && (
        <>
          <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" />
          <path d="M4 4v4h4M4 13a8 8 0 0 0 14.5 4.5L20 16" />
          <path d="M20 20v-4h-4" />
        </>
      )}
      {name === "chevron" && <path d="m9 18 6-6-6-6" />}
      {name === "wallet" && (
        <>
          <path d="M20 7V5a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a3 3 0 0 1-3-3V6" />
          <path d="M16 13h2" />
        </>
      )}
      {name === "shield" && (
        <>
          <path d="M12 3 4.5 6v5.5c0 5 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.5 7.5-9.5V6Z" />
          <path d="m9 12 2 2 4-4" />
        </>
      )}
      {name === "spark" && (
        <>
          <path d="m12 3 1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3Z" />
          <path d="M19 16.5 19.8 18.7 22 19.5l-2.2.8L19 22.5l-.8-2.2-2.2-.8 2.2-.8Z" />
        </>
      )}
      {name === "clock" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </>
      )}
      {name === "alert" && (
        <>
          <path d="M12 3 2.5 20h19Z" />
          <path d="M12 9v5M12 17h.01" />
        </>
      )}
      {name === "info" && (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </>
      )}
      {name === "settings" && (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 1.7-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V20h-2.4v-.1a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1-1.7-1.7.1-.1A1.7 1.7 0 0 0 8.4 15a1.7 1.7 0 0 0-1.6-1H6.7v-2.4h.1a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.7-1.7.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6V6h2.4v.1a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.7 1.7-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.1V15h-.1a1.7 1.7 0 0 0-1.6 1Z" />
        </>
      )}
      {name === "plus" && <path d="M12 5v14M5 12h14" />}
    </svg>
  );
};

const StatusBar = () => {
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const time = now.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  return (
    <div className="flex shrink-0 items-center justify-between px-6 pb-1 pt-3 text-[11px] font-semibold text-soft">
      <span className="tabular-nums">{time}</span>
      <div className="flex items-center gap-1.5">
        <span className="flex items-end gap-0.5">
          <span className="h-1.5 w-0.5 rounded-sm bg-current" />
          <span className="h-2 w-0.5 rounded-sm bg-current" />
          <span className="h-2.5 w-0.5 rounded-sm bg-current" />
          <span className="h-3 w-0.5 rounded-sm bg-current opacity-40" />
        </span>
        <svg viewBox="0 0 16 12" className="h-3 w-4 fill-current">
          <path d="M8 11.5 5.4 8.9a3.7 3.7 0 0 1 5.2 0Z" />
          <path d="M8 6.2c1.8 0 3.4.7 4.6 1.9l-1.4 1.4A4.5 4.5 0 0 0 8 8.2a4.5 4.5 0 0 0-3.2 1.3L3.4 8.1A6.5 6.5 0 0 1 8 6.2Z" opacity=".7" />
        </svg>
        <span className="relative h-3 w-6 rounded-[3px] border border-current p-0.5">
          <span className="block h-full w-3.5 rounded-[1px] bg-emerald-400" />
          <span className="absolute -right-0.5 top-1/2 h-1.5 w-0.5 -translate-y-1/2 rounded-r bg-current opacity-60" />
        </span>
      </div>
    </div>
  );
};

const BottomNav = ({
  tab,
  onChange,
}: {
  tab: Tab;
  onChange: (tab: Tab) => void;
}) => {
  const items: Array<{ key: Tab; label: string; icon: IconName }> = [
    { key: "home", label: "Home", icon: "home" },
    { key: "closure", label: "Closure", icon: "calculator" },
    { key: "nr", label: "NR", icon: "calendar" },
    { key: "statement", label: "Statement", icon: "file" },
    { key: "more", label: "More", icon: "grid" },
  ];
  return (
    <nav className="shrink-0 px-4 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-1">
      <div className="nav-dock flex items-center justify-between gap-1 rounded-[26px] p-1.5 backdrop-blur-2xl">
        {items.map((item) => {
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              onClick={() => onChange(item.key)}
              aria-label={item.label}
              className={`flex h-11 items-center justify-center gap-1.5 rounded-full transition-all duration-300 ${
                active
                  ? "accent-bg flex-1 px-3 shadow-lg"
                  : "w-11 text-muted hover:text-soft"
              }`}
            >
              <Icon
                name={item.icon}
                className={`h-[18px] w-[18px] shrink-0 ${
                  active ? "" : "opacity-80"
                }`}
              />
              <span
                className={`overflow-hidden whitespace-nowrap text-[10px] font-semibold transition-all duration-300 ${
                  active
                    ? "max-w-[72px] opacity-100"
                    : "max-w-0 opacity-0"
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};

const ScreenTitle = ({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) => (
  <div>
    <h1 className="text-xl font-bold tracking-tight text-strong">{title}</h1>
    <p className="mt-0.5 text-[11px] text-muted">{subtitle}</p>
  </div>
);

const MobileField = ({
  label,
  value,
  onChange,
  prefix,
  suffix,
  step = "1",
  min = 0,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  prefix?: string;
  suffix?: string;
  step?: string;
  min?: number;
}) => (
  <label className="block">
    <span className="text-[11px] font-medium text-muted">{label}</span>
    <div className="mt-1.5 flex items-center rounded-xl border app-border app-inset px-3 focus-accent">
      {prefix && <span className="mr-1 text-sm text-muted">{prefix}</span>}
      <input
        type="number"
        min={min}
        step={step}
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          onChange(Number.isFinite(next) ? Math.max(min, next) : 0);
        }}
        className="w-full bg-transparent py-2.5 text-sm font-semibold text-strong outline-none tabular-nums"
      />
      {suffix && <span className="ml-1 text-xs text-muted">{suffix}</span>}
    </div>
  </label>
);

const DateField = ({
  label,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) => (
  <label className="block">
    <span className="text-[11px] font-medium text-muted">{label}</span>
    <input
      type="date"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="mt-1.5 w-full rounded-xl border app-border app-inset px-3 py-2.5 text-xs text-strong outline-none app-date focus-accent disabled:opacity-50"
    />
  </label>
);

const Toggle = ({
  checked,
  onChange,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
}) => (
  <button
    type="button"
    onClick={() => onChange(!checked)}
    className={`relative h-7 w-12 rounded-full transition-colors ${
      checked ? "accent-bg" : "app-toggle-off"
    }`}
    aria-pressed={checked}
  >
    <span
      className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
        checked ? "left-6" : "left-1"
      }`}
    />
  </button>
);

const tierText = (tier: PenaltyTier): string => {
  if (tier === "TIER_2") return "Tier 2";
  if (tier === "TIER_1") return "Tier 1";
  return "Tier 0";
};

const TierPill = ({
  tier,
  overdueMonths,
}: {
  tier: PenaltyTier;
  overdueMonths: number;
}) => {
  const cls =
    tier === "TIER_2"
      ? "danger-soft danger danger-ring"
      : tier === "TIER_1"
      ? "warning-soft warning warning-ring"
      : "app-soft text-soft app-ring";
  return (
    <span
      className={`rounded-full px-2 py-1 text-[10px] font-semibold ring-1 ${cls}`}
    >
      {tierText(tier)}
      {tier === "TIER_2" ? ` · ${overdueMonths} mo` : ""}
    </span>
  );
};

const StatCard = ({
  label,
  value,
  icon,
  iconClass,
}: {
  label: string;
  value: string;
  icon: IconName;
  iconClass: string;
}) => (
  <div className="rounded-2xl border app-border app-surface p-3.5">
    <div className="flex items-center justify-between">
      <p className="text-[10px] font-medium text-muted">{label}</p>
      <span
        className={`flex h-6 w-6 items-center justify-center rounded-lg ${iconClass}`}
      >
        <Icon name={icon} className="h-3.5 w-3.5" />
      </span>
    </div>
    <p className="mt-2 text-sm font-semibold text-strong tabular-nums">
      {value}
    </p>
  </div>
);

const TotalItem = ({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string;
  highlight?: boolean;
}) => (
  <div
    className={`rounded-xl p-2.5 ${
      highlight
        ? "accent-soft ring-1 accent-ring"
        : "app-inset"
    }`}
  >
    <p className="text-[9px] text-muted">{label}</p>
    <p
      className={`mt-0.5 text-xs font-semibold tabular-nums ${
        highlight ? "accent" : "text-strong"
      }`}
    >
      {value}
    </p>
  </div>
);

const DetailCard = ({
  title,
  rows,
}: {
  title: string;
  rows: Array<{ label: string; value: string; accent?: string }>;
}) => (
  <div className="rounded-2xl border app-border app-surface p-4">
    <p className="text-xs font-semibold text-soft">{title}</p>
    <div className="mt-2 divide-y app-divide">
      {rows.map((row) => (
        <div
          key={row.label}
          className="flex items-center justify-between py-2 text-[11px]"
        >
          <span className="text-muted">{row.label}</span>
          <span
            className={`font-medium tabular-nums ${
              row.accent ?? "text-strong"
            }`}
          >
            {row.value}
          </span>
        </div>
      ))}
    </div>
  </div>
);

const PolicyMini = ({
  tier,
  rate,
  note,
  tone,
}: {
  tier: string;
  rate: string;
  note: string;
  tone: "slate" | "amber" | "rose";
}) => {
  const tones = {
    slate: "app-border app-surface text-soft",
    amber: "warning-border warning-soft warning",
    rose: "danger-border danger-soft danger",
  };
  return (
    <div className={`rounded-xl border p-3 ${tones[tone]}`}>
      <p className="text-[9px] font-semibold uppercase tracking-wider">
        {tier}
      </p>
      <p className="mt-1 text-sm font-bold tabular-nums">{rate}</p>
      <p className="mt-0.5 text-[9px] leading-tight text-muted">{note}</p>
    </div>
  );
};

const THEME_OPTIONS: Array<{
  id: Theme;
  name: string;
  description: string;
  swatch: string;
  preview: string;
}> = [
  {
    id: "aura",
    name: "Aura",
    description: "Warm editorial · ecommerce inspired",
    swatch: "bg-[#F4EFE8] text-[#1C1917] ring-1 ring-[#E2D6C8]",
    preview: "Aa",
  },
  {
    id: "midnight",
    name: "Midnight",
    description: "Deep banking blue · glass surfaces",
    swatch: "bg-[#0E1626] text-[#67E8F9] ring-1 ring-white/10",
    preview: "Aa",
  },
];

const LoanAutoClosureMobileApp = () => {
  const [tab, setTab] = useState<Tab>("home");
  const [booting, setBooting] = useState(true);
  const [splashFading, setSplashFading] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);

  const [loanAmt, setLoanAmt] = useState(300000);
  const [monthlyPrincipal, setMonthlyPrincipal] = useState(3750);
  const [outstandingPrincipal, setOutstandingPrincipal] = useState(225000);
  const [annualRate, setAnnualRate] = useState(12);
  const [slot, setSlot] = useState<1 | 2>(2);
  const [roundingMode, setRoundingMode] = useState<RoundingMode>("NEAREST");
  const [principalAdjustment, setPrincipalAdjustment] = useState(0);
  const [interestAdjustment, setInterestAdjustment] = useState(0);

  const [hasNR, setHasNR] = useState(false);
  const [nrIntervals, setNrIntervals] = useState<NRIntervalDraft[]>([
    { id: "nr-1", fromDate: "2026-09-15", toDate: "2026-11-13" },
  ]);
  const [asOfDate, setAsOfDate] = useState("2026-11-13");
  const [currentMonthMode, setCurrentMonthMode] =
    useState<CurrentMonthMode>("AUTO");
  const [paidOverrides, setPaidOverrides] = useState<Record<string, number>>(
    {}
  );
  const [copied, setCopied] = useState(false);
  const [theme, setTheme] = useState<Theme>(() => {
    try {
      const saved = window.localStorage.getItem("fibe-theme");
      if (saved === "aura" || saved === "midnight") {
        return saved;
      }
    } catch {
      // ignore storage access errors
    }
    return "aura";
  });

  useEffect(() => {
    try {
      window.localStorage.setItem("fibe-theme", theme);
    } catch {
      // ignore storage access errors
    }
  }, [theme]);

  const calc = useMemo(
    () =>
      computeLoanClosure({
        loanAmt,
        monthlyPrincipal,
        outstandingPrincipal,
        annualRate,
        slot,
        roundingMode,
        principalAdjustment,
        interestAdjustment,
        hasNR,
        nrIntervals: nrIntervals.map(({ fromDate, toDate }) => ({
          fromDate,
          toDate,
        })),
        asOfDate,
        currentMonthMode,
        paidOverrides,
      }),
    [
      loanAmt,
      monthlyPrincipal,
      outstandingPrincipal,
      annualRate,
      slot,
      roundingMode,
      principalAdjustment,
      interestAdjustment,
      hasNR,
      nrIntervals,
      asOfDate,
      currentMonthMode,
      paidOverrides,
    ]
  );

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => setSplashFading(true), 2250);
    const endTimer = window.setTimeout(() => setBooting(false), 2800);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(endTimer);
    };
  }, []);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  const updatePaidOverride = (monthKey: string, value: number) => {
    setPaidOverrides((current) => ({
      ...current,
      [monthKey]: Math.max(0, value),
    }));
  };

  const addNrInterval = () => {
    setNrIntervals((current) => {
      const last = current[current.length - 1];
      const fromDate = last ? nextMonthStart(last.toDate) : asOfDate;
      return [
        ...current,
        {
          id: `nr-${Date.now()}-${current.length}`,
          fromDate,
          toDate: fromDate,
        },
      ];
    });
  };

  const updateNrInterval = (
    id: string,
    field: "fromDate" | "toDate",
    value: string
  ) => {
    setNrIntervals((current) =>
      current.map((interval) =>
        interval.id === id ? { ...interval, [field]: value } : interval
      )
    );
  };

  const removeNrInterval = (id: string) => {
    setNrIntervals((current) =>
      current.filter((interval) => interval.id !== id)
    );
  };

  const resetDashboard = () => {
    setLoanAmt(300000);
    setMonthlyPrincipal(3750);
    setOutstandingPrincipal(225000);
    setAnnualRate(12);
    setSlot(2);
    setRoundingMode("NEAREST");
    setPrincipalAdjustment(0);
    setInterestAdjustment(0);
    setHasNR(false);
    setNrIntervals([
      { id: "nr-1", fromDate: "2026-09-15", toDate: "2026-11-13" },
    ]);
    setAsOfDate("2026-11-13");
    setCurrentMonthMode("AUTO");
    setPaidOverrides({});
    setCopied(false);
  };

  const copyStatement = async () => {
    const lines = [
      "FIBE LOAN MANAGEMENT",
      "LOAN AUTO-CLOSURE STATEMENT",
      "----------------------------------------",
      `Loan Amount: ${money(loanAmt)}`,
      `Monthly Principal: ${money(monthlyPrincipal)}`,
      `Outstanding Principal: ${money(outstandingPrincipal)}`,
      `Monthly Interest (intt_amount): ${money(calc.monthlyInterest)}`,
      `Constant EMI: ${money(calc.constantEMI)}`,
      `Duration: ${calc.n} months (${calc.paidCount} paid / ${calc.futureCount} future)`,
      "",
      "NR INSTALLMENTS",
      ...(calc.activeNRRows.length > 0
        ? calc.activeNRRows.map(
            (row) =>
              `${row.label} (Interval ${row.intervalIndex}): Unpaid ${money(
                row.unpaidPrincipal
              )} | Interest ${money(row.normalInterest)} | Penalty ${money(
                row.penaltyAmount
              )} | Total ${money(row.monthTotalPayable)}`
          )
        : ["No active NR installments"]),
      `NR Principal: ${money(calc.nrPrincipal)}`,
      `NR Normal Interest: ${money(calc.nrInterest)}`,
      `NR Penalty: ${money(calc.totalPenalty)}`,
      `NR Combined Total: ${money(calc.nrCombinedTotal)}`,
      "",
      "SETTLEMENT",
      `Gross Closure Principal: ${money(calc.grossClosurePrincipal)}`,
      `Gross Closure Interest: ${money(calc.grossInterestPayable)}`,
      `Principal Adjustment: ${money(principalAdjustment)}`,
      `Interest Adjustment: ${money(interestAdjustment)}`,
      `Net Closure Principal: ${money(calc.netClosurePrincipal)}`,
      `Net Closure Interest: ${money(calc.netClosureInterest)}`,
      `FINAL CLOSURE AMOUNT: ${money(calc.finalClosureAmount)}`,
      `Interest Saved: ${money(calc.interestSaved)}`,
      "",
      "Powered by Kova Studios",
    ];
    const text = lines.join("\n");

    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const chartData = [
    {
      name: "Early Closure",
      principal: calc.netClosurePrincipal,
      interest: calc.netClosureInterest,
    },
    {
      name: "Continuing EMIs",
      principal: calc.remainingPrincipal,
      interest: calc.remainingScheduledInterest,
    },
  ];

  const progressPct = Math.min(
    100,
    Math.round((calc.paidCount / Math.max(1, calc.n)) * 100)
  );

  const currentHour = new Date().getHours();
  const greeting =
    currentHour < 12
      ? "Good morning"
      : currentHour < 17
      ? "Good afternoon"
      : "Good evening";

  const renderHome = () => (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-muted">
            {greeting}, Akshay
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-strong">
            Loan Auto-Closure
          </h1>
          <p className="mt-0.5 text-[11px] text-muted">
            {new Date().toLocaleDateString("en-IN", {
              weekday: "long",
              day: "numeric",
              month: "short",
            })}
          </p>
        </div>
        <span className="rounded-full positive-soft px-2.5 py-1 text-[10px] font-semibold positive ring-1 positive-ring">
          Live
        </span>
      </div>

      {/* Hero closure card */}
      <div className="hero-card relative overflow-hidden rounded-[28px] p-5 text-white hero-shadow">
        <div className="absolute -right-12 -top-16 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-20 -left-12 h-48 w-48 rounded-full bg-emerald-300/10 blur-2xl" />
        <div className="relative">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/70">
              Final closure amount
            </p>
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[9px] font-semibold text-white/90 backdrop-blur">
              Settlement
            </span>
          </div>
          <p className="hero-amount mt-2 text-[32px] font-bold leading-tight tracking-tight text-white tabular-nums">
            {money(calc.finalClosureAmount)}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-400/20 px-2.5 py-1 text-[10px] font-semibold text-emerald-100 ring-1 ring-emerald-300/20">
              Saved {money(calc.interestSaved)}
            </span>
            <span className="text-[10px] text-white/60">vs continuing EMIs</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-white/15 pt-3">
            <div>
              <p className="text-[9px] uppercase tracking-wider text-white/60">
                Outstanding
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white tabular-nums">
                {money(calc.grossClosurePrincipal)}
              </p>
            </div>
            <div>
              <p className="text-[9px] uppercase tracking-wider text-white/60">
                Closure interest
              </p>
              <p className="mt-0.5 text-sm font-semibold text-white tabular-nums">
                {money(calc.grossInterestPayable)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Monthly EMI"
          value={money(calc.constantEMI)}
          icon="wallet"
          iconClass="accent-soft accent"
        />
        <StatCard
          label="Monthly interest"
          value={money(calc.monthlyInterest)}
          icon="spark"
          iconClass="accent-soft accent"
        />
        <StatCard
          label="Paid / remaining"
          value={`${calc.paidCount} / ${calc.futureCount}`}
          icon="clock"
          iconClass="positive-soft positive"
        />
        <StatCard
          label="NR unpaid"
          value={hasNR ? `${calc.nrUnpaidCount} months` : "—"}
          icon="alert"
          iconClass="warning-soft warning"
        />
      </div>

      {/* Progress */}
      <div className="rounded-2xl border app-border app-surface p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-soft">Loan progress</p>
          <p className="text-[11px] font-semibold accent">
            {progressPct}%
          </p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full app-track">
          <div
            className="h-2 rounded-full accent-gradient"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-muted">
          <span>{calc.paidCount} paid</span>
          <span>{calc.futureCount} remaining of {calc.n} months</span>
        </div>
      </div>

      {/* NR preview */}
      {hasNR && calc.activeNRRows.length > 0 ? (
        <div className="rounded-2xl border app-border app-surface p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-soft">
                NR installments
              </p>
              <p className="text-[10px] text-muted">
                {calc.nrUnpaidCount} unpaid · {money(calc.nrCombinedTotal)}
              </p>
            </div>
            <button
              onClick={() => setTab("nr")}
              className="flex items-center gap-1 text-[11px] font-medium accent"
            >
              View all <Icon name="chevron" className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-3 space-y-2">
            {calc.activeNRRows.slice(0, 3).map((row) => (
              <div
                key={row.monthKey}
                className="flex items-center justify-between rounded-xl app-inset p-3"
              >
                <div>
                  <p className="text-xs font-medium text-soft">
                    {row.label}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted">
                    {tierText(row.tier)}
                    {row.tier === "TIER_2"
                      ? ` · ${row.overdueMonths} month(s)`
                      : ""}
                  </p>
                </div>
                <p className="text-xs font-semibold text-strong tabular-nums">
                  {money(row.monthTotalPayable)}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed app-border app-soft p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl warning-soft warning">
              <Icon name="alert" className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-soft">
                No NR installments
              </p>
              <p className="mt-0.5 text-[10px] text-muted">
                Enable the NR generator to track unpaid months.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setHasNR(true);
              setTab("nr");
            }}
            className="mt-3 w-full rounded-xl app-soft py-2.5 text-xs font-semibold accent ring-1 app-ring transition-colors active:bg-white/10"
          >
            Enable NR tracking
          </button>
        </div>
      )}

      {/* Trust card */}
      <div className="flex items-center gap-3 rounded-2xl border app-border app-surface p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl accent-soft accent">
          <Icon name="shield" className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs font-semibold text-soft">
            Society-grade settlement
          </p>
          <p className="mt-0.5 text-[10px] leading-relaxed text-muted">
            Auditable closure calculation with fixed Tier 0 / 1 / 2 policy.
          </p>
        </div>
      </div>
    </div>
  );

  const renderClosure = () => (
    <div className="space-y-4">
      <ScreenTitle
        title="Loan Configuration"
        subtitle="Core variables & settlement adjustments"
      />

      <div className="space-y-4 rounded-2xl border app-border app-surface p-4">
        <MobileField
          label="Original sanctioned loan amount"
          value={loanAmt}
          onChange={setLoanAmt}
          prefix="₹"
        />
        <MobileField
          label="Monthly principal / instal_amt"
          value={monthlyPrincipal}
          onChange={setMonthlyPrincipal}
          prefix="₹"
        />
        <MobileField
          label="Latest ledger outstanding principal"
          value={outstandingPrincipal}
          onChange={setOutstandingPrincipal}
          prefix="₹"
        />
        <MobileField
          label="Annual interest rate"
          value={annualRate}
          onChange={setAnnualRate}
          step="0.01"
          suffix="%"
        />

        <div>
          <p className="mb-1.5 text-[11px] font-medium text-muted">
            Disbursement slot
          </p>
          <div className="grid grid-cols-2 gap-1 rounded-xl app-inset p-1 ring-1 app-ring">
            {[
              { value: 1 as const, label: "Slot 1 · 1 mo" },
              { value: 2 as const, label: "Slot 2 · 2 mo" },
            ].map((option) => (
              <button
                key={option.value}
                onClick={() => setSlot(option.value)}
                className={`rounded-lg py-2 text-[11px] font-semibold transition-colors ${
                  slot === option.value
                    ? "accent-bg accent-contrast"
                    : "text-muted"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="mb-1.5 text-[11px] font-medium text-muted">
            Loan rounding mode
          </p>
          <div className="grid grid-cols-3 gap-1 rounded-xl app-inset p-1 ring-1 app-ring">
            {(
              [
                { value: "NEAREST", label: "Nearest" },
                { value: "FLOOR", label: "Down" },
                { value: "CEIL", label: "Up" },
              ] as Array<{ value: RoundingMode; label: string }>
            ).map((option) => (
              <button
                key={option.value}
                onClick={() => setRoundingMode(option.value)}
                className={`rounded-lg py-2 text-[10px] font-semibold transition-colors ${
                  roundingMode === option.value
                    ? "accent-bg accent-contrast"
                    : "text-muted"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="rounded-2xl border app-border app-surface p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-soft">
            Settlement adjustments
          </p>
          <button
            onClick={() => {
              setPrincipalAdjustment(0);
              setInterestAdjustment(0);
            }}
            className="flex items-center gap-1 text-[10px] font-medium accent"
          >
            <Icon name="refresh" className="h-3 w-3" /> Reset
          </button>
        </div>
        <div className="mt-3 space-y-3">
          <MobileField
            label="Principal adjustment deduction"
            value={principalAdjustment}
            onChange={setPrincipalAdjustment}
            prefix="₹"
          />
          <MobileField
            label="Interest adjustment deduction"
            value={interestAdjustment}
            onChange={setInterestAdjustment}
            prefix="₹"
          />
        </div>
      </div>

      <div className="rounded-2xl border accent-border accent-soft-2 p-4">
        <p className="text-[9px] font-semibold uppercase tracking-[0.18em] accent">
          Live final closure
        </p>
        <p className="mt-1 text-2xl font-bold text-strong tabular-nums">
          {money(calc.finalClosureAmount)}
        </p>
        <div className="mt-2 flex items-center justify-between text-[10px]">
          <span className="text-muted">
            Net principal {money(calc.netClosurePrincipal)}
          </span>
          <span className="positive">
            Saved {money(calc.interestSaved)}
          </span>
        </div>
      </div>
    </div>
  );

  const renderNR = () => (
    <div className="space-y-4">
      <ScreenTitle
        title="NR Installments"
        subtitle="Multiple NR intervals & fixed penalty policy"
      />

      <div className="rounded-2xl border app-border app-surface p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-soft">
              Unpaid NR installments
            </p>
            <p className="mt-0.5 text-[10px] text-muted">
              Add one or more unpaid stretches
            </p>
          </div>
          <Toggle checked={hasNR} onChange={setHasNR} />
        </div>

        {hasNR && (
          <div className="mt-4 space-y-3">
            <DateField
              label="Till / as-of date"
              value={asOfDate}
              onChange={setAsOfDate}
            />

            <div>
              <div className="mb-2 flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-medium text-muted">
                    NR intervals
                  </p>
                  <p className="mt-0.5 text-[9px] leading-relaxed text-faint">
                    Add each unpaid stretch separately. Regular months between
                    intervals are skipped.
                  </p>
                </div>
                <span className="shrink-0 rounded-full app-soft px-2 py-1 text-[9px] font-semibold text-muted">
                  {nrIntervals.length}{" "}
                  {nrIntervals.length === 1 ? "interval" : "intervals"}
                </span>
              </div>

              <div className="space-y-2">
                {nrIntervals.map((interval, index) => (
                  <div
                    key={interval.id}
                    className="rounded-xl border app-border app-inset p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-muted">
                        Interval {index + 1}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeNrInterval(interval.id)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-muted transition-colors hover:bg-[var(--danger-soft)] hover:text-[var(--danger)]"
                        aria-label={`Remove interval ${index + 1}`}
                      >
                        <Icon
                          name="plus"
                          className="h-3.5 w-3.5 rotate-45"
                        />
                      </button>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <DateField
                        label="From"
                        value={interval.fromDate}
                        onChange={(value) =>
                          updateNrInterval(
                            interval.id,
                            "fromDate",
                            value
                          )
                        }
                      />
                      <DateField
                        label="To"
                        value={interval.toDate}
                        onChange={(value) =>
                          updateNrInterval(interval.id, "toDate", value)
                        }
                      />
                    </div>
                    {interval.fromDate > interval.toDate ? (
                      <p className="mt-1.5 text-[9px] danger">
                        From date must be before the To date.
                      </p>
                    ) : interval.fromDate > asOfDate ? (
                      <p className="mt-1.5 text-[9px] warning">
                        This interval starts after the as-of date.
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={addNrInterval}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed app-border app-soft px-3 py-2.5 text-[10px] font-semibold text-muted transition-colors hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              >
                <Icon name="plus" className="h-3.5 w-3.5" />
                Add another NR interval
              </button>
            </div>

            <div>
              <p className="mb-1.5 text-[11px] font-medium text-muted">
                Current month treatment
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { value: "AUTO", label: "Auto by date" },
                    { value: "TIER_0", label: "Tier 0 · 0%" },
                    { value: "TIER_1", label: "Tier 1 · 0.25%" },
                    { value: "EXCLUDE", label: "Exclude current" },
                  ] as Array<{ value: CurrentMonthMode; label: string }>
                ).map((option) => (
                  <button
                    key={option.value}
                    onClick={() => setCurrentMonthMode(option.value)}
                    className={`rounded-xl border px-3 py-2 text-[10px] font-semibold transition-colors ${
                      currentMonthMode === option.value
                        ? "accent-border-strong accent-soft accent"
                        : "app-border app-inset text-muted"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2">
        <PolicyMini
          tier="Tier 0"
          rate="0%"
          note={`Day 1–${FIXED_POLICY.gracePeriodDays}`}
          tone="slate"
        />
        <PolicyMini
          tier="Tier 1"
          rate={`${FIXED_POLICY.tier1RatePercent}%`}
          note="Day 16–month end"
          tone="amber"
        />
        <PolicyMini
          tier="Tier 2"
          rate={`${FIXED_POLICY.tier2RatePercentMonthly}%/mo`}
          note="Following months"
          tone="rose"
        />
      </div>

      {hasNR ? (
        <>
          {calc.nrRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed app-border app-soft p-6 text-center">
              <p className="text-xs font-semibold text-soft">
                No months generated
              </p>
              <p className="mt-1 text-[10px] text-muted">
                Add a valid NR interval to build the register.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {calc.nrRows.map((row) => (
                <NRMonthCard
                  key={row.monthKey}
                  row={row}
                  onChangePaid={updatePaidOverride}
                />
              ))}
            </div>
          )}

          <div className="rounded-2xl border accent-border accent-soft-2 p-4">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold accent">NR totals</p>
              <span className="rounded-full accent-soft px-2 py-1 text-[9px] font-semibold accent">
                {calc.nrUnpaidCount} active
              </span>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <TotalItem
                label="NR principal"
                value={money(calc.nrPrincipal)}
              />
              <TotalItem
                label="Normal interest"
                value={money(calc.nrInterest)}
              />
              <TotalItem
                label="Total penalty"
                value={money(calc.totalPenalty)}
              />
              <TotalItem
                label="Combined NR"
                value={money(calc.nrCombinedTotal)}
                highlight
              />
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-2xl border border-dashed app-border app-soft p-6 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl warning-soft warning">
            <Icon name="calendar" className="h-6 w-6" />
          </div>
          <p className="mt-3 text-sm font-semibold text-soft">
            NR tracking is off
          </p>
          <p className="mx-auto mt-1 max-w-[240px] text-[10px] leading-relaxed text-muted">
            Enable unpaid NR installments to generate a month-by-month
            principal, interest and penalty register.
          </p>
          <button
            onClick={() => setHasNR(true)}
            className="mt-4 rounded-xl accent-bg px-5 py-2.5 text-xs font-semibold accent-contrast"
          >
            Enable NR tracking
          </button>
        </div>
      )}
    </div>
  );

  const renderStatement = () => (
    <div className="space-y-4">
      <ScreenTitle
        title="Settlement Statement"
        subtitle="Settlement with separated NR interest & penalty"
      />

      <div className="rounded-2xl border positive-border bg-gradient-to-br from-emerald-500/15 via-cyan-500/10 to-transparent p-4">
        <p className="text-[9px] font-semibold uppercase tracking-[0.18em] positive">
          Final loan closure amount
        </p>
        <p className="mt-1 text-3xl font-bold text-strong tabular-nums">
          {money(calc.finalClosureAmount)}
        </p>
        <p className="mt-1 text-[10px] text-muted">
          Net principal {money(calc.netClosurePrincipal)} + net interest{" "}
          {money(calc.netClosureInterest)}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <span className="rounded-full positive-soft px-2.5 py-1 text-[10px] font-semibold positive">
            Saved {money(calc.interestSaved)}
          </span>
          <span className="text-[10px] text-muted">
            vs continuing EMIs
          </span>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <StatCard
          label="Total installments"
          value={String(calc.n)}
          icon="calendar"
          iconClass="accent-soft accent"
        />
        <StatCard
          label="Principal paid"
          value={String(calc.paidCount)}
          icon="check"
          iconClass="positive-soft positive"
        />
        <StatCard
          label="Future installments"
          value={String(calc.futureCount)}
          icon="clock"
          iconClass="accent-soft accent"
        />
        <StatCard
          label="Monthly EMI"
          value={money(calc.constantEMI)}
          icon="wallet"
          iconClass="warning-soft warning"
        />
      </div>

      <DetailCard
        title="Interest breakdown"
        rows={[
          { label: "Total RB interest", value: money(calc.totalRBInterest) },
          { label: "Slot delay interest", value: money(calc.delayInterest) },
          { label: "Monthly interest", value: money(calc.monthlyInterest) },
          { label: "Average RB interest", value: money(calc.avgRbInterest) },
          {
            label: "Average-principal interest",
            value: money(calc.apInterest),
          },
          {
            label: "NR normal interest",
            value: money(calc.nrInterest),
            accent: "accent",
          },
          {
            label: "NR penalty",
            value: money(calc.totalPenalty),
            accent: "warning",
          },
        ]}
      />

      <DetailCard
        title="Final settlement"
        rows={[
          {
            label: "Gross closure principal",
            value: money(calc.grossClosurePrincipal),
          },
          {
            label: "Gross closure interest",
            value: money(calc.grossInterestPayable),
          },
          {
            label: "Less: principal adjustment",
            value: `− ${money(principalAdjustment)}`,
            accent: "danger",
          },
          {
            label: "Less: interest adjustment",
            value: `− ${money(interestAdjustment)}`,
            accent: "danger",
          },
          {
            label: "Net closure principal",
            value: money(calc.netClosurePrincipal),
          },
          {
            label: "Net closure interest",
            value: money(calc.netClosureInterest),
          },
        ]}
      />

      <div className="rounded-2xl border app-border app-surface p-4">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-soft">
            Closure comparison
          </p>
          <span className="text-[9px] text-muted">Stacked payout</span>
        </div>
        <div className="mt-3 h-[220px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 4, left: -18, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="name"
                tick={{ fill: "#94a3b8", fontSize: 9 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#94a3b8", fontSize: 9 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v) =>
                  "₹" + Number(v).toLocaleString("en-IN")
                }
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#020617",
                  border: "1px solid #1e293b",
                  borderRadius: 10,
                  color: "#e2e8f0",
                  fontSize: 11,
                }}
                formatter={(value: any, name: any) => [
                  money(Number(value)),
                  name === "principal" ? "Principal" : "Interest",
                ]}
              />
              <Bar
                dataKey="principal"
                stackId="a"
                fill="#0EA5E9"
                name="Principal"
                radius={[0, 0, 4, 4]}
              />
              <Bar
                dataKey="interest"
                stackId="a"
                fill="#10B981"
                name="Interest"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <button
        onClick={copyStatement}
        className="flex w-full items-center justify-center gap-2 rounded-2xl accent-gradient py-3 text-xs font-bold accent-contrast shadow-lg hero-shadow transition-transform active:scale-[0.99]"
      >
        <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />
        {copied ? "Statement copied" : "Copy statement"}
      </button>
    </div>
  );

  const renderMore = () => (
    <div className="space-y-4">
      <ScreenTitle
        title="Policy & Settings"
        subtitle="Fixed society rules, audit trace & app information"
      />

      <div className="rounded-2xl border app-border app-surface p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-soft">Appearance</p>
            <p className="text-[10px] text-muted">Switch the visual system</p>
          </div>
          <Icon name="settings" className="h-4 w-4 accent" />
        </div>
        <div className="mt-3 space-y-2">
          {THEME_OPTIONS.map((option) => {
            const active = theme === option.id;
            return (
              <button
                key={option.id}
                onClick={() => setTheme(option.id)}
                className={`flex w-full items-center gap-3 rounded-xl border p-2.5 text-left transition-all ${
                  active
                    ? "accent-border accent-soft"
                    : "app-border app-inset"
                }`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold ${option.swatch}`}
                >
                  {option.preview}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-semibold text-strong">
                    {option.name}
                  </span>
                  <span className="block truncate text-[9px] text-muted">
                    {option.description}
                  </span>
                </span>
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-full ${
                    active ? "accent-bg" : "app-soft text-faint"
                  }`}
                >
                  {active ? (
                    <Icon name="check" className="h-3 w-3" />
                  ) : (
                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <PolicyMini
          tier="Tier 0"
          rate="0%"
          note={`Day 1–${FIXED_POLICY.gracePeriodDays}`}
          tone="slate"
        />
        <PolicyMini
          tier="Tier 1"
          rate={`${FIXED_POLICY.tier1RatePercent}%`}
          note="Day 16–month end"
          tone="amber"
        />
        <PolicyMini
          tier="Tier 2"
          rate={`${FIXED_POLICY.tier2RatePercentMonthly}%/mo`}
          note="Following months"
          tone="rose"
        />
      </div>

      <div className="rounded-2xl border app-border app-surface p-4">
        <p className="text-xs font-semibold text-soft">
          Calculation trace
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {[
            ["Interest difference", money(calc.monthlyInterestDiff)],
            ["Avg remaining principal", money(calc.avgRemainingPrincipal)],
            ["Future principal", money(calc.futurePrincipal)],
            ["Delay months", String(calc.delayMonths)],
            ["Remaining EMIs", money(calc.remainingEmiTotal)],
            ["Total adjustments", money(calc.totalDeductions)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl app-inset p-2.5">
              <p className="text-[9px] text-muted">{label}</p>
              <p className="mt-0.5 text-[11px] font-semibold text-strong tabular-nums">
                {value}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border app-border app-surface p-4">
        <div className="flex items-center gap-3">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white p-1.5 ring-1 app-ring">
            <img
              src="./fibe-logo.svg"
              alt="Fibe Technologies logo"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="text-sm font-bold text-strong">Fibe Technologies</p>
            <p className="text-[10px] text-muted">
              Loan Management · Version 1.0
            </p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-xl app-inset p-3">
          <KovaMark className="h-5 w-5" />
          <div>
            <p className="text-[10px] font-semibold text-soft">
              Designed &amp; built by Kova Studios
            </p>
            <p className="text-[9px] text-muted">
              Society banking, reimagined.
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border warning-border warning-soft p-4">
        <p className="text-[11px] font-semibold warning">
          Implementation notes
        </p>
        <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted">
          <li>
            • Tier 0 grace applies from day 1 through day 15 at 0% penalty.
          </li>
          <li>
            • Tier 1 is a one-time 0.25% charge from day 16 through month-end.
          </li>
          <li>
            • Tier 2 starts the following month at 1.25% per completed overdue
            month, non-compounded.
          </li>
          <li>
            • NR normal interest is kept separate from penalty and remains part
            of the closure calculation.
          </li>
          <li>
            • Partial principal payments reduce the penalty base for that
            month.
          </li>
        </ul>
      </div>

      <button
        onClick={resetDashboard}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border danger-border danger-soft py-3 text-xs font-semibold danger transition-colors active:danger-soft"
      >
        <Icon name="refresh" className="h-4 w-4" /> Reset dashboard
      </button>

      <p className="pb-1 text-center text-[9px] text-faint">
        Calculation preview only · Not connected to the production ledger
      </p>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#050A14] md:flex md:items-center md:justify-center md:py-6">
      {booting && <SplashScreen fading={splashFading} />}
      <div
        data-theme={theme}
        className="app-frame relative mx-auto flex h-screen w-full max-w-[430px] flex-col overflow-hidden md:h-[860px] md:rounded-[2.75rem] md:border-[6px] md:border-slate-800 md:shadow-[0_40px_120px_-20px_rgba(0,0,0,0.9)]"
      >
        <StatusBar />
        <header className="flex shrink-0 items-center justify-between px-5 pb-2 pt-2">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-2xl bg-white p-1 ring-1 app-ring">
              <img
                src="./fibe-icon.svg"
                alt="Fibe logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] accent">
                Fibe
              </p>
              <p className="text-sm font-semibold text-strong">
                Loan Management
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button className="relative flex h-10 w-10 items-center justify-center rounded-full app-soft ring-1 app-ring">
              <Icon name="bell" className="h-5 w-5 text-soft" />
              <span className="absolute right-2.5 top-2.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-full accent-gradient text-[11px] font-bold accent-contrast">
              AC
            </div>
          </div>
        </header>

        <main
          ref={mainRef}
          className="no-scrollbar flex-1 overflow-y-auto px-5 pb-5"
        >
          {tab === "home" && renderHome()}
          {tab === "closure" && renderClosure()}
          {tab === "nr" && renderNR()}
          {tab === "statement" && renderStatement()}
          {tab === "more" && renderMore()}
        </main>

        <BottomNav tab={tab} onChange={setTab} />
      </div>
    </div>
  );
};

const NRMonthCard = ({
  row,
  onChangePaid,
}: {
  row: NRRow;
  onChangePaid: (monthKey: string, value: number) => void;
}) => (
  <div className="rounded-2xl border app-border app-surface p-4">
    <div className="flex items-start justify-between">
      <div>
        <p className="text-sm font-semibold text-strong">{row.label}</p>
        <div className="mt-1 flex flex-wrap items-center gap-1">
          <span
            className={`inline-block rounded-full px-2 py-0.5 text-[9px] ${
              row.isCurrentMonth
                ? "accent-soft accent"
                : "app-track text-muted"
            }`}
          >
            {row.isCurrentMonth ? "Current month" : "Previous month"}
          </span>
          <span className="inline-block rounded-full app-soft px-2 py-0.5 text-[9px] text-muted">
            Interval {row.intervalIndex}
          </span>
        </div>
      </div>
      <TierPill tier={row.tier} overdueMonths={row.overdueMonths} />
    </div>

    <div className="mt-3 flex items-end justify-between">
      <div>
        <p className="text-[9px] uppercase tracking-wider text-muted">
          Unpaid principal
        </p>
        <p className="mt-0.5 text-lg font-bold text-strong tabular-nums">
          {money(row.unpaidPrincipal)}
        </p>
      </div>
      <div className="text-right">
        <p className="text-[9px] uppercase tracking-wider text-muted">
          Month total
        </p>
        <p className="mt-0.5 text-sm font-semibold accent tabular-nums">
          {money(row.monthTotalPayable)}
        </p>
      </div>
    </div>

    <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
      <div className="rounded-xl app-inset p-2.5">
        <p className="text-muted">Due principal</p>
        <p className="mt-0.5 font-semibold text-soft tabular-nums">
          {money(row.duePrincipal)}
        </p>
      </div>
      <label className="rounded-xl app-inset p-2.5">
        <span className="text-muted">Paid principal</span>
        <input
          type="number"
          min="0"
          step="1"
          value={row.paidPrincipal}
          onChange={(e) => onChangePaid(row.monthKey, Number(e.target.value))}
          className="mt-0.5 w-full bg-transparent font-semibold text-strong outline-none tabular-nums"
        />
      </label>
      <div className="rounded-xl app-inset p-2.5">
        <p className="text-muted">Normal interest</p>
        <p className="mt-0.5 font-semibold text-soft tabular-nums">
          {money(row.normalInterest)}
        </p>
      </div>
      <div className="rounded-xl app-inset p-2.5">
        <p className="text-muted">Penalty</p>
        <p className="mt-0.5 font-semibold warning tabular-nums">
          {money(row.penaltyAmount)}
        </p>
      </div>
    </div>
  </div>
);

export { LoanAutoClosureMobileApp };
export default LoanAutoClosureMobileApp;