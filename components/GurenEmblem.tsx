"use client";

export type GurenState = "idle" | "listening" | "thinking" | "speaking";
export type GurenSize = "xs" | "sm" | "md" | "lg";

interface GurenEmblemProps {
  size?: GurenSize;
  state?: GurenState;
  className?: string;
  label?: string;
}

const SIZE_CLASSES: Record<GurenSize, string> = {
  xs: "h-6 w-6",
  sm: "h-8 w-8",
  md: "h-12 w-12",
  lg: "h-20 w-20",
};

/**
 * Animated inline SVG emblem for Guren (紅蓮 - Crimson Lotus Learning Guide).
 * Zero purple: uses sumi charcoal (#141E25), indigo-slate (#1E3A5F), warm washi (#FAF8F4),
 * and vermilion (#C94A38 / #E46B54). Respects `prefers-reduced-motion` automatically via CSS.
 */
export function GurenEmblem({
  size = "md",
  state = "idle",
  className = "",
  label,
}: GurenEmblemProps) {
  const isActive = state !== "idle";

  return (
    <span
      className={`guren-emblem guren-state-${state} relative inline-flex shrink-0 items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="h-full w-full overflow-visible"
        focusable="false"
      >
        {/* Warm Washi Ground Disc */}
        <circle cx="32" cy="32" r="29" fill="#FAF8F4" stroke="#E4DDD0" strokeWidth="1.5" />

        {/* Outer Resonance Ring (rotates subtly when Guren is listening or thinking) */}
        <circle
          cx="32"
          cy="32"
          r="26"
          stroke="#1E3A5F"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="116 48"
          className={isActive ? "guren-ring-active" : "guren-ring-idle"}
        />

        {/* Secondary Vermilion Accent Arc */}
        <path
          d="M 18 14 A 23 23 0 0 1 48 16"
          stroke="#C94A38"
          strokeWidth="2.4"
          strokeLinecap="round"
          pathLength={1}
          className="guren-arc-draw"
        />

        {/* Inner Lantern / Studio Seal Circle */}
        <circle cx="32" cy="33" r="18.5" fill="#141E25" />

        {/* Left & Right Lotus Petals */}
        <path
          d="M 32 45 C 22.5 42 18.5 34.5 22 25.5 C 25.5 28 28.5 33 32 39.5 Z"
          fill="#C94A38"
          className="guren-petal-left"
        />
        <path
          d="M 32 45 C 41.5 42 45.5 34.5 42 25.5 C 38.5 28 35.5 33 32 39.5 Z"
          fill="#C94A38"
          className="guren-petal-right"
        />

        {/* Center Crimson Lotus Flame */}
        <path
          d="M 32 18.5 C 36.8 24.5 38.5 31.8 35.6 38.8 C 34.5 41.4 33.2 43.2 32 45 C 30.8 43.2 29.5 41.4 28.4 38.8 C 25.5 31.8 27.2 24.5 32 18.5 Z"
          fill="#E46B54"
          className="guren-core-flame"
        />

        {/* Warm Washi Inner Core Highlight */}
        <path
          d="M 32 27.5 C 34 30.8 34.4 34.8 32 39 C 29.6 34.8 30 30.8 32 27.5 Z"
          fill="#FAF8F4"
          className="guren-core-spark"
        />

        {/* Floating Top Ember Dot */}
        <circle cx="32" cy="12" r="2" fill="#C94A38" className="guren-ember-dot" />
      </svg>
    </span>
  );
}
