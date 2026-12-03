"use client";

export function ShopMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 23 V9 h8.2 a5.2 5.2 0 0 1 0 10.4 H9" fill="none" stroke="currentColor" strokeWidth="1.7" />
      <path d="M16.5 14.2 h6.2" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}
