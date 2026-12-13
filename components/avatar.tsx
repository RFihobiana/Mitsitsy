import { cn } from "@/lib/utils";

export function Avatar({
  profile,
  size = 40,
  className,
}: {
  profile: { name: string; avatar?: string };
  size?: number;
  className?: string;
}) {
  const initials =
    profile.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "?";
  const style = { width: size, height: size, fontSize: size * 0.4 };

  return profile.avatar ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={profile.avatar}
      alt=""
      style={style}
      className={cn("shrink-0 rounded-full object-cover", className)}
    />
  ) : (
    <span
      aria-hidden
      style={style}
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-primary/15 font-semibold text-primary",
        className,
      )}
    >
      {initials}
    </span>
  );
}
