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
  ["#3f3f46", "#a1a1aa"],
  ["#52525b", "#d4d4d8"],
  ["#27272a", "#71717a"],
  ["#71717a", "#e4e4e7"],
  ["#44444b", "#c4c4c9"],
  ["#18181b", "#8b8b93"]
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
