import type { CSSProperties } from "react";
import { initials } from "../../lib/format";

interface AvatarProps {
  name: string;
  src?: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  ringColor?: string;
  className?: string;
}

const gradients = [
  ["#8b5cf6", "#06b6d4"],
  ["#22c55e", "#84cc16"],
  ["#f97316", "#ef4444"],
  ["#3b82f6", "#8b5cf6"],
  ["#ec4899", "#f97316"],
  ["#14b8a6", "#22c55e"]
];

function gradientFor(name: string): [string, string] {
  const seed = Array.from(name).reduce((sum, character) => sum + character.charCodeAt(0), 0);
  return gradients[seed % gradients.length] as [string, string];
}

/** Profilbild mit Initialen-Fallback und optionalem Rollenring. */
export function Avatar({ name, src, size = "md", ringColor, className = "" }: AvatarProps) {
  const [from, to] = gradientFor(name || "?");
  const style = {
    "--avatar-from": from,
    "--avatar-to": to,
    borderColor: ringColor
  } as CSSProperties;

  return (
    <span
      className={`avatar avatar-${size} ${className}`.trim()}
      style={style}
      title={name}
    >
      {src ? (
        <img src={src} alt={name} loading="lazy" />
      ) : (
        <span className="avatar-initials">{initials(name || "?")}</span>
      )}
    </span>
  );
}
