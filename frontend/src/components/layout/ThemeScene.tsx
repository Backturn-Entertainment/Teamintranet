import { useMemo } from "react";
import type { CSSProperties } from "react";
import {
  buildSceneParticles,
  CHRISTMAS_LIGHTS,
  type ThemeId
} from "../../lib/themes";

interface ThemeSceneProps {
  theme: ThemeId;
  className?: string;
}

function noise(seed: number): number {
  const value = Math.sin(seed * 17.13 + 41.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Erzeugt eine weiche Hügelkette als SVG-Pfad. */
function hillPath(base: number, height: number, seed: number): string {
  const points = Array.from({ length: 9 }, (_, index) => {
    const x = (index / 8) * 1440;
    const y = base - height * (0.35 + noise(seed + index) * 0.9);
    return `${x.toFixed(0)} ${y.toFixed(0)}`;
  });
  return `M0 560 L0 ${base} L${points.join(" L")} L1440 ${base} L1440 560 Z`;
}

/** Erzeugt eine Reihe von Tannensilhouetten. */
function pinePath(base: number, height: number, step: number, seed: number): string {
  let path = `M0 ${base}`;
  const count = Math.ceil(1440 / step);
  for (let index = 0; index < count; index += 1) {
    const start = index * step;
    const center = start + step / 2;
    const treeHeight = height * (0.5 + noise(seed + index) * 0.85);
    path += ` L${(center - step * 0.09).toFixed(0)} ${base}`;
    path += ` L${center.toFixed(0)} ${(base - treeHeight).toFixed(0)}`;
    path += ` L${(center + step * 0.09).toFixed(0)} ${base}`;
  }
  return `${path} L1440 560 L0 560 Z`;
}

const buildings = [
  { x: 0, width: 86, height: 118 },
  { x: 104, width: 62, height: 178 },
  { x: 184, width: 118, height: 96 },
  { x: 322, width: 74, height: 152 },
  { x: 414, width: 130, height: 122 },
  { x: 566, width: 58, height: 196 },
  { x: 642, width: 106, height: 134 },
  { x: 770, width: 72, height: 168 },
  { x: 862, width: 128, height: 108 },
  { x: 1012, width: 64, height: 188 },
  { x: 1094, width: 116, height: 130 },
  { x: 1230, width: 78, height: 162 },
  { x: 1326, width: 114, height: 112 }
];

function Landscape({ theme }: { theme: ThemeId }) {
  if (theme === "graphite") return null;

  if (theme === "rain") {
    return (
      <svg className="theme-landscape" viewBox="0 0 1440 560" preserveAspectRatio="none">
        <g className="city">
          {buildings.map((building, index) => (
            <rect
              key={index}
              x={building.x}
              y={560 - building.height}
              width={building.width}
              height={building.height}
            />
          ))}
        </g>
        <g className="city-windows">
          {buildings.flatMap((building, buildingIndex) =>
            Array.from({ length: Math.floor(building.height / 34) }, (_, row) =>
              Array.from({ length: Math.max(2, Math.floor(building.width / 30)) }, (_, column) => (
                <rect
                  key={`${buildingIndex}-${row}-${column}`}
                  x={building.x + 12 + column * 26}
                  y={560 - building.height + 16 + row * 30}
                  width={5}
                  height={8}
                />
              ))
            )
          )}
        </g>
        <path className="ground" d="M0 560 L1440 560 L1440 520 L0 520 Z" />
      </svg>
    );
  }

  if (theme === "midnight") {
    return (
      <svg className="theme-landscape" viewBox="0 0 1440 560" preserveAspectRatio="none">
        <path className="ridge ridge-far" d={hillPath(300, 150, 4)} />
        <path
          className="ridge ridge-mid"
          d="M0 560 L0 330 L170 210 L320 300 L520 170 L700 310 L880 220 L1080 320 L1260 230 L1440 330 L1440 560 Z"
        />
        <path className="ridge ridge-near" d={hillPath(440, 90, 11)} />
      </svg>
    );
  }

  if (theme === "winter") {
    return (
      <svg className="theme-landscape" viewBox="0 0 1440 560" preserveAspectRatio="none">
        <path className="ridge ridge-far" d={hillPath(290, 140, 8)} />
        <path className="ridge ridge-mid" d={hillPath(390, 100, 16)} />
        <path className="ridge ridge-pine" d={pinePath(468, 118, 46, 23)} />
        <path className="ground" d="M0 560 L1440 560 L1440 474 Q1100 448 720 476 Q360 502 0 470 Z" />
      </svg>
    );
  }

  if (theme === "christmas") {
    return (
      <svg className="theme-landscape" viewBox="0 0 1440 560" preserveAspectRatio="none">
        <path className="ridge ridge-far" d={hillPath(350, 90, 31)} />
        <path className="ridge ridge-pine" d={pinePath(452, 156, 58, 37)} />
        <path className="ground" d="M0 560 L1440 560 L1440 486 Q1080 456 760 486 Q390 518 0 482 Z" />
      </svg>
    );
  }

  if (theme === "autumn") {
    return (
      <svg className="theme-landscape" viewBox="0 0 1440 560" preserveAspectRatio="none">
        <path className="ridge ridge-far" d={hillPath(310, 120, 43)} />
        <path className="ridge ridge-mid" d={hillPath(400, 88, 51)} />
        <path className="ridge ridge-near" d={hillPath(480, 54, 59)} />
        <g className="tree-line">
          <path d="M1120 484 L1120 372 M1120 408 L1082 378 M1120 430 L1156 392 M1118 452 L1090 428 M1121 391 L1144 360" />
        </g>
      </svg>
    );
  }

  if (theme === "spring") {
    return (
      <svg className="theme-landscape" viewBox="0 0 1440 560" preserveAspectRatio="none">
        <path className="ridge ridge-far" d={hillPath(330, 100, 67)} />
        <path className="ridge ridge-mid" d={hillPath(420, 74, 73)} />
        <path className="ridge ridge-near" d={hillPath(500, 42, 79)} />
      </svg>
    );
  }

  return (
    <svg className="theme-landscape" viewBox="0 0 1440 560" preserveAspectRatio="none">
      <path className="ridge ridge-far" d={hillPath(340, 86, 83)} />
      <path className="ridge ridge-mid" d={hillPath(430, 66, 89)} />
      <path className="ridge ridge-near" d={hillPath(505, 38, 97)} />
    </svg>
  );
}

/** Animierte Hintergrundszene für ein Theme. */
export function ThemeScene({ theme, className = "" }: ThemeSceneProps) {
  const particles = useMemo(() => buildSceneParticles(theme), [theme]);

  return (
    <div className={`theme-scene theme-${theme}${className ? ` ${className}` : ""}`} aria-hidden="true">
      <div className="theme-sky" />
      <div className="theme-sun" />
      <div className="theme-moon" />
      <div className="theme-grid" />
      <Landscape theme={theme} />
      <div className="theme-particles">
        {particles.map((particle, index) => (
          <span
            key={index}
            style={
              {
                "--p-x": `${particle.left}%`,
                "--p-y": `${particle.top}%`,
                "--p-size": `${particle.size}px`,
                "--p-delay": `${particle.delay}s`,
                "--p-duration": `${particle.duration}s`,
                "--p-drift": `${particle.drift}px`,
                "--p-spin": `${particle.spin}deg`,
                "--p-opacity": particle.opacity
              } as CSSProperties
            }
          />
        ))}
      </div>
      {theme === "christmas" && (
        <div className="theme-lights">
          {CHRISTMAS_LIGHTS.map((light, index) => (
            <span
              key={index}
              style={
                {
                  "--l-x": `${light.x}%`,
                  "--l-drop": `${light.drop}px`,
                  "--l-delay": `${light.delay}s`
                } as CSSProperties
              }
            />
          ))}
        </div>
      )}
      <div className="theme-shade" />
      <div className="theme-grain" />
    </div>
  );
}
