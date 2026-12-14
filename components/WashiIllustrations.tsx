import Image from "next/image";

/**
 * Handcrafted Washi & Sumi vector motifs inspired by BENKYO's selected
 * Study-Journal aesthetic (`design-concepts/01-study-journal.png` & `02-study-path.png`).
 * Zero purple; uses indigo-slate (#1E3A5F), vermilion (#C94A38), and ink-wash neutrals.
 */

export function BenkyoLogoMark({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#fff9f0] ring-1 ring-black/10 ${className}`}
    >
      <Image
        src="/images/benkyo-sun-mark.png"
        alt="BENKYO Shimatsu sun and Mount Fuji emblem"
        width={48}
        height={48}
        priority
        className="h-full w-full scale-[1.3] object-contain"
      />
    </span>
  );
}

export function EnsoBrushMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <circle cx="32" cy="32" r="24" fill="#C94A38" fillOpacity="0.1" />
      <path
        d="M36.5 11.2C23.6 9.5 12.1 18.8 11.1 31.8C10.1 44.8 19.8 54.6 32.8 54.4C45.3 54.2 54.6 44.5 53.7 31.9C53.2 24.4 48.7 17.8 42.1 14.3"
        stroke="#C94A38"
        strokeWidth="5.4"
        strokeLinecap="round"
      />
      <path
        d="M20 42.5C25.5 38.2 31.5 34.4 39.5 33.2C44.1 32.5 47.6 33.4 50.2 35.1"
        stroke="#1E3A5F"
        strokeWidth="2.8"
        strokeLinecap="round"
        opacity="0.72"
      />
    </svg>
  );
}

export function FujiBlossomArtwork({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Distant Mount Fuji Sumi-e Silhouette */}
      <path
        d="M40 232C96 226 146 184 198 118C207 107 224 107 233 118C285 184 335 226 392 232Z"
        fill="#1E3A5F"
        fillOpacity="0.16"
      />
      <path
        d="M174 148L198 118C207 107 224 107 233 118L257 148C241 141 232 146 216 141C200 136 190 144 174 148Z"
        fill="#FFFFFF"
        fillOpacity="0.88"
      />
      {/* Pine Foreground Ridge */}
      <path
        d="M18 242C82 228 145 234 210 226C275 218 338 228 402 242Z"
        fill="#1E3A5F"
        fillOpacity="0.1"
      />
      {/* Plum Branch & Blossoms */}
      <path
        d="M236 52C278 62 328 54 388 22"
        stroke="#171B24"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeOpacity="0.58"
      />
      <path
        d="M294 56C312 72 332 82 362 84"
        stroke="#171B24"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeOpacity="0.48"
      />
      {[
        { cx: 256, cy: 48, r: 7 },
        { cx: 288, cy: 38, r: 8.5 },
        { cx: 318, cy: 60, r: 7.5 },
        { cx: 344, cy: 34, r: 9 },
        { cx: 368, cy: 52, r: 7 },
        { cx: 356, cy: 84, r: 6.5 },
      ].map((flower) => (
        <g key={`${flower.cx}-${flower.cy}`}>
          <circle
            cx={flower.cx}
            cy={flower.cy}
            r={flower.r}
            fill="#C94A38"
            fillOpacity="0.78"
          />
          <circle
            cx={flower.cx}
            cy={flower.cy}
            r={flower.r * 0.32}
            fill="#FAF8F4"
          />
        </g>
      ))}
    </svg>
  );
}
