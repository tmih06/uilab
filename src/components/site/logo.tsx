import { Link } from "@/lib/navigation";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <img
      src="/icon.png"
      alt=""
      aria-hidden="true"
      width={300}
      height={300}
      className={cn("h-6 w-6 object-contain", className)}
    />
  );
}

/** The block mark and the wordmark, set in Orbitron. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label={`${siteConfig.name} home`}
      className={cn(
        "flex items-center gap-2 rounded-md font-logo text-[0.9375rem] font-bold tracking-[0.08em]",
        className,
      )}
    >
      <LogoMark />
      {siteConfig.name}
    </Link>
  );
}
