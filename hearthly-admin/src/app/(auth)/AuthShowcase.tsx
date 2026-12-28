"use client";

import {
  ArrowLeftRight,
  IndianRupee,
  ShieldCheck,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { iconSizes } from "@/components/icons";
import { cn } from "@/components/ui/cn";
import { ease, spring } from "@/components/motion/presets";

/** What the console is for, one slide each (the matching card in the picture lights up). */
export const FEATURES: {
  key: string;
  title: string;
  body: string;
  card: { title: string; detail: string };
  icon: LucideIcon;
  tone: "leaf" | "marigold" | "indigo";
}[] = [
  {
    key: "verification",
    title: "Verification",
    body: "Aadhaar, police and skill checks, done before anyone can be booked.",
    card: { title: "Police verified", detail: "Sunita D. · Cook" },
    icon: ShieldCheck,
    tone: "leaf",
  },
  {
    key: "dispatch",
    title: "Bookings and dispatch",
    body: "Every booking live, and a substitute on the way when a worker cannot come.",
    card: { title: "Substitute on the way", detail: "Arrives in 18 min" },
    icon: ArrowLeftRight,
    tone: "marigold",
  },
  {
    key: "payouts",
    title: "Payments and payouts",
    body: "Partner earnings paid by UPI, with failed transfers in one queue.",
    card: { title: "UPI payout sent", detail: "₹1,240 · Ramesh K." },
    icon: IndianRupee,
    tone: "leaf",
  },
  {
    key: "staff",
    title: "Staff and audit",
    body: "Invite staff, give each the right role, and see every sensitive action.",
    card: {
      title: "Role changed to Finance",
      detail: "Logged in the audit trail",
    },
    icon: UsersRound,
    tone: "indigo",
  },
];

/** Where each feature card floats over the picture (percent of the picture box). */
const CARD_SPOTS = [
  "left-0 top-0",
  "right-0 top-0",
  "left-0 bottom-0",
  "right-0 bottom-0",
];

const toneClass = {
  leaf: "bg-leaf-soft text-leaf-text",
  marigold: "bg-marigold-soft text-marigold-text",
  indigo: "bg-indigo-soft text-ink",
} as const;

const SLIDE_MS = 5000;

/**
 * Left half of the sign-in pages (large screens): a drawn picture of the homes and
 * workers Hearthly serves, cards for what the console does, and a caption that cycles
 * through them. Decorative: the picture is hidden from screen readers; the caption and
 * its dots are a small carousel. Nothing moves with "reduce motion" on.
 */
export function AuthShowcase() {
  const reduce = useReducedMotion();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reduce || paused) return;
    const t = setInterval(
      () => setActive((i) => (i + 1) % FEATURES.length),
      SLIDE_MS,
    );
    return () => clearInterval(t);
  }, [reduce, paused]);

  const feature = FEATURES[active];

  return (
    <aside
      className="relative hidden overflow-hidden bg-ink text-white lg:flex lg:flex-col"
      data-testid="auth-showcase"
    >
      {/* Soft brand glows */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-marigold/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 bottom-0 size-112 rounded-full bg-leaf/20 blur-3xl"
      />

      <div className="relative flex flex-1 flex-col gap-10 px-14 py-12">
        <header className="flex flex-col gap-1">
          <span className="font-display text-display-l leading-none font-extrabold text-on-dark-marigold">
            Hearthly{" "}
            <span className="text-screen-title font-semibold text-white">
              Admin
            </span>
          </span>
          <span className="text-body text-on-dark-muted">
            The operations console behind verified home help.
          </span>
        </header>

        <div className="relative mx-auto flex w-full max-w-2xl flex-1 items-center xl:max-w-3xl">
          <div className="relative w-full">
            <CityScene animate={!reduce} />
            {FEATURES.map((f, i) => (
              <FeatureCard
                key={f.key}
                feature={f}
                index={i}
                active={i === active}
                className={CARD_SPOTS[i]}
                onSelect={() => setActive(i)}
              />
            ))}
          </div>
        </div>

        <section
          aria-roledescription="carousel"
          aria-label="What the console does"
          className="flex flex-col gap-4"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <div className="min-h-24">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={feature.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.3, ease: ease.out }}
                aria-roledescription="slide"
                aria-label={`${active + 1} of ${FEATURES.length}`}
                className="flex max-w-lg flex-col gap-1.5"
              >
                <h2 className="font-display text-hero-question font-bold text-white">
                  {feature.title}
                </h2>
                <p className="text-body-l text-on-dark-muted">{feature.body}</p>
              </m.div>
            </AnimatePresence>
          </div>
          <div className="flex items-center gap-2">
            {FEATURES.map((f, i) => (
              <button
                key={f.key}
                type="button"
                aria-label={`Show ${f.title}`}
                aria-current={i === active ? "true" : undefined}
                onClick={() => setActive(i)}
                className="flex h-touch items-center"
              >
                <m.span
                  layout
                  transition={spring.snappy}
                  className={cn(
                    "block h-1.5 rounded-pill",
                    i === active
                      ? "w-8 bg-on-dark-marigold"
                      : "w-3 bg-on-dark-muted/40 hover:bg-on-dark-muted/70",
                  )}
                />
              </button>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
}

function FeatureCard({
  feature,
  index,
  active,
  className,
  onSelect,
}: {
  feature: (typeof FEATURES)[number];
  index: number;
  active: boolean;
  className: string;
  onSelect: () => void;
}) {
  const Icon = feature.icon;
  return (
    <m.div
      className={cn("absolute", className)}
      initial={{ opacity: 0, y: 16, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ ...spring.enter, delay: 0.25 + index * 0.12 }}
    >
      {/* Gentle float, each card on its own rhythm. */}
      <m.div
        animate={{ y: [0, -7, 0] }}
        transition={{
          duration: 5 + index * 0.8,
          repeat: Infinity,
          ease: "easeInOut",
          delay: index * 0.6,
        }}
      >
        <m.button
          type="button"
          tabIndex={-1}
          aria-hidden
          onClick={onSelect}
          animate={{ scale: active ? 1.06 : 1, opacity: active ? 1 : 0.88 }}
          transition={spring.snappy}
          className={cn(
            "flex items-center gap-2.5 rounded-card bg-surface py-2.5 pr-4 pl-2.5 text-left text-ink shadow-md",
            active && "ring-2 ring-on-dark-marigold",
          )}
        >
          <span
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-full",
              toneClass[feature.tone],
            )}
          >
            <Icon size={iconSizes.rowS} aria-hidden />
          </span>
          <span className="flex flex-col">
            <span className="text-small font-semibold">
              {feature.card.title}
            </span>
            <span className="text-small text-text-muted">
              {feature.card.detail}
            </span>
          </span>
        </m.button>
      </m.div>
    </m.div>
  );
}

/** Window lights per tower: [column, row, lit]. A few flicker on and off. */
const towerWindows = (cols: number, rows: number, seed: number) =>
  Array.from({ length: cols * rows }, (_, i) => {
    const c = i % cols;
    const r = Math.floor(i / cols);
    const v = (i * 37 + seed * 11) % 10;
    return { c, r, lit: v < 4, flicker: v === 1 };
  });

/**
 * The picture: a housing society and an independent house at dusk, a worker's route
 * between them with a moving dot (a booking on its way). Drawn in the brand colours.
 */
function CityScene({ animate }: { animate: boolean }) {
  const route = "M 118 352 C 200 398, 320 392, 446 334";
  const towers = [
    { x: 70, y: 150, w: 92, h: 190, cols: 3, rows: 7, seed: 1 },
    { x: 176, y: 92, w: 112, h: 248, cols: 4, rows: 9, seed: 2 },
    { x: 302, y: 176, w: 72, h: 164, cols: 2, rows: 6, seed: 3 },
  ];
  return (
    <svg
      viewBox="0 0 680 520"
      className="w-full"
      role="presentation"
      aria-hidden
      data-testid="auth-illustration"
    >
      <g transform="translate(60 40)">
        {/* Moon and its glow */}
        <circle cx="270" cy="40" r="40" className="fill-on-dark-marigold/10" />
        <circle cx="270" cy="40" r="22" className="fill-on-dark-marigold/80" />

        {/* Stars */}
        {[
          [60, 60],
          [130, 36],
          [250, 40],
          [360, 70],
          [530, 170],
          [400, 130],
        ].map(([x, y], i) => (
          <m.circle
            key={`${x}-${y}`}
            cx={x}
            cy={y}
            r={2}
            className="fill-on-dark-muted"
            initial={{ opacity: 0.5 }}
            animate={animate ? { opacity: [0.2, 0.9, 0.2] } : { opacity: 0.5 }}
            transition={{
              duration: 3 + (i % 3),
              repeat: animate ? Infinity : 0,
              delay: i * 0.4,
            }}
          />
        ))}

        {/* Ground */}
        <rect
          x="20"
          y="338"
          width="520"
          height="70"
          rx="18"
          className="fill-dark-surface"
        />

        {/* Society towers */}
        {towers.map((t) => (
          <g key={t.seed}>
            <rect
              x={t.x}
              y={t.y}
              width={t.w}
              height={t.h}
              rx="6"
              className="fill-dark-surface stroke-on-dark-muted/20"
              strokeWidth="1.5"
            />
            {towerWindows(t.cols, t.rows, t.seed).map((w) => {
              const gapX = (t.w - 16) / t.cols;
              const x = t.x + 8 + w.c * gapX + (gapX - 14) / 2;
              const y = t.y + 14 + w.r * 24;
              return w.flicker && animate ? (
                <m.rect
                  key={`${w.c}-${w.r}`}
                  x={x}
                  y={y}
                  width="14"
                  height="12"
                  rx="2"
                  className="fill-on-dark-marigold"
                  animate={{ opacity: [1, 0.15, 1, 1] }}
                  transition={{
                    duration: 4 + t.seed,
                    repeat: Infinity,
                    delay: w.r * 0.3,
                  }}
                />
              ) : (
                <rect
                  key={`${w.c}-${w.r}`}
                  x={x}
                  y={y}
                  width="14"
                  height="12"
                  rx="2"
                  className={
                    w.lit ? "fill-on-dark-marigold" : "fill-on-dark-muted/15"
                  }
                />
              );
            })}
          </g>
        ))}

        {/* Independent house */}
        <g>
          <rect
            x="398"
            y="262"
            width="104"
            height="78"
            rx="4"
            className="fill-indigo-soft"
          />
          <path d="M 388 268 L 450 218 L 512 268 Z" className="fill-marigold" />
          <rect
            x="440"
            y="300"
            width="22"
            height="40"
            rx="3"
            className="fill-leaf"
          />
          <rect
            x="410"
            y="282"
            width="20"
            height="16"
            rx="2"
            className="fill-on-dark-marigold"
          />
          <rect
            x="472"
            y="282"
            width="20"
            height="16"
            rx="2"
            className="fill-on-dark-marigold"
          />
        </g>

        {/* Trees */}
        <circle cx="372" cy="318" r="16" className="fill-leaf" />
        <rect
          x="369"
          y="326"
          width="6"
          height="14"
          rx="2"
          className="fill-leaf-text"
        />
        <circle cx="48" cy="322" r="13" className="fill-on-dark-leaf/70" />

        {/* The worker's route: from the society gate to the house */}
        <path
          d={route}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="2 10"
          className="stroke-on-dark-marigold/70"
        />
        {/* Start pin (worker) and end pin (home) */}
        <g transform="translate(118 352)">
          <circle r="13" className="fill-marigold" />
          <circle r="5" className="fill-ink" />
        </g>
        <g transform="translate(446 334)">
          <circle r="13" className="fill-leaf" />
          <path
            d="M -5 0 L -1 4 L 6 -4"
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="stroke-white"
          />
        </g>
        {/* The booking on its way */}
        {animate ? (
          <circle r="7" className="fill-white" data-testid="route-dot">
            <animateMotion dur="6s" repeatCount="indefinite" path={route} />
          </circle>
        ) : (
          <circle cx="282" cy="386" r="7" className="fill-white" />
        )}
      </g>
    </svg>
  );
}
