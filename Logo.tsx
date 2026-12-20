import Image from "next/image";
import Link from "next/link";

type Size = "sm" | "md" | "lg" | "xl";

const SIZES: Record<Size, { px: number; text: string; gap: string }> = {
  sm: { px: 28, text: "text-lg", gap: "gap-2" },
  md: { px: 40, text: "text-2xl", gap: "gap-2.5" },
  lg: { px: 64, text: "text-4xl", gap: "gap-3" },
  xl: { px: 160, text: "text-5xl", gap: "gap-4" },
};

interface LogoProps {
  size?: Size;
  showText?: boolean;
  priority?: boolean;
  href?: string | null; // pass null to render without a link
  className?: string;
}

export default function Logo({
  size = "md",
  showText = true,
  priority = false,
  href = "/",
  className = "",
}: LogoProps) {
  const s = SIZES[size];

  const content = (
    <span className={`inline-flex items-center ${s.gap} ${className}`}>
      <Image
        src="/brand/logo-256.webp"
        alt={showText ? "" : "ApexDaily logo"}
        width={s.px}
        height={s.px}
        priority={priority}
        className="rounded-full shadow-[0_0_18px_rgba(212,175,55,0.35)]"
      />
      {showText && (
        <span className={`${s.text} leading-none tracking-tight text-[var(--text)]`}>
          <span className="font-normal">Apex</span>
          <span className="font-extrabold bg-gradient-to-b from-[#F5D77A] to-[#B8860B] bg-clip-text text-transparent">
            Daily
          </span>
        </span>
      )}
    </span>
  );

  if (href === null) return content;
  return (
    <Link href={href} aria-label="ApexDaily home" className="inline-flex rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold)]">
      {content}
    </Link>
  );
}
