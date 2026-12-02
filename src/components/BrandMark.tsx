// The spec's brand mark: an 8-point star made of two squares, one turned by
// 45 degrees, with a centre dot in the page colour.
export function BrandMark({ size = 48 }: { size?: number }) {
  return (
    <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 48 48">
      <rect x="10" y="10" width="28" height="28" fill="var(--button)" />
      <rect x="10" y="10" width="28" height="28" fill="var(--button)" transform="rotate(45 24 24)" />
      <circle cx="24" cy="24" r="6" fill="var(--ground)" />
    </svg>
  );
}
