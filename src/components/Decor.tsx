"use client";

// Decoration on deep green: a faint pattern of gold eight-point stars, and a
// simple drawn skyline of domes and minarets. Both are hidden from screen
// readers. Colours come from the tokens. On Home only, the pattern drifts very
// slowly and a few stars twinkle; the skyline never moves. Nothing moves when
// the device asks for less motion.
import { useId } from "react";
import styles from "./decor.module.css";
import { useReducedMotion } from "./motion";

/** One eight-point star: two squares, one turned by 45 degrees, centred on 0,0. */
function Star({ size }: { size: number }) {
  const half = size / 2;
  return (
    <>
      <rect x={-half} y={-half} width={size} height={size} />
      <rect x={-half} y={-half} width={size} height={size} transform="rotate(45)" />
    </>
  );
}

/** A few brighter stars, which twinkle on Home (see decor.module.css). */
const TWINKLES = [
  { x: 12, y: 18, size: 7 },
  { x: 38, y: 9, size: 5 },
  { x: 64, y: 22, size: 6 },
  { x: 86, y: 12, size: 5 },
  { x: 55, y: 48, size: 4 },
];

export function StarPattern({ moving = false }: { moving?: boolean }) {
  const id = useId().replace(/:/g, "");
  const reduced = useReducedMotion();
  // The animation classes are only given when motion is wanted.
  const animate = moving && !reduced;
  return (
    <div
      className={[styles.stars, animate && styles.moving].filter(Boolean).join(" ")}
      data-motion={moving ? (animate ? "on" : "off") : undefined}
      aria-hidden="true"
    >
      {/* One tile larger than the band on each side, so that it can drift by one tile. */}
      <svg className={styles.field} focusable="false">
        <defs>
          <pattern id={`stars-${id}`} width="56" height="56" patternUnits="userSpaceOnUse">
            <g className={styles.patternStar} transform="translate(28 28)">
              <Star size={9} />
            </g>
            <g className={styles.patternStar} transform="translate(0 0)">
              <Star size={5} />
            </g>
            <g className={styles.patternStar} transform="translate(56 0)">
              <Star size={5} />
            </g>
            <g className={styles.patternStar} transform="translate(0 56)">
              <Star size={5} />
            </g>
            <g className={styles.patternStar} transform="translate(56 56)">
              <Star size={5} />
            </g>
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#stars-${id})`} />
      </svg>
      {moving && (
        <svg className={styles.twinkles} viewBox="0 0 100 60" preserveAspectRatio="none" focusable="false">
          {TWINKLES.map((star, index) => (
            <g
              key={index}
              className={[styles.twinkle, animate && styles.twinkling].filter(Boolean).join(" ")}
              data-index={index}
              transform={`translate(${star.x} ${star.y}) scale(0.18)`}
            >
              <Star size={star.size * 2} />
            </g>
          ))}
        </svg>
      )}
    </div>
  );
}

/** Domes and minarets along the bottom of the Home hero, filled with the page colour. */
export function Skyline() {
  return (
    <svg
      className={styles.skyline}
      viewBox="0 0 1200 120"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 120V96c40-2 70-6 96-6h20V70l6-14 6 14v20h40c0-28 18-46 40-54 22 8 40 26 40 54h30V58l5-12 5 12v32h70c6-38 34-62 70-72 36 10 64 34 70 72h50V54l6-16 6 16v36h40c0-24 14-40 32-46 18 6 32 22 32 46h120c0-20 12-34 28-40 16 6 28 20 28 40h46V62l5-12 5 12v28h60c4-30 26-50 54-58 28 8 50 28 54 58h34V66l6-14 6 14v24h40c20 0 40 4 60 6v24Z" />
    </svg>
  );
}
