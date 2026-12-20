/** Subtle, crisp inline SVG Christmas tree for the header next to "FreeCal". */
export function ChristmasTreeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0 drop-shadow-[0_1px_3px_rgba(16,185,129,0.35)]"
    >
      {/* Trunk */}
      <rect x="10.2" y="18.5" width="3.6" height="3.2" rx="0.8" fill="#92400e" />

      {/* Layered pine foliage */}
      <path d="M12 12.2L5.2 19H18.8L12 12.2Z" fill="#047857" />
      <path d="M12 8.2L6.6 14.4H17.4L12 8.2Z" fill="#059669" />
      <path d="M12 4.6L8 10.2H16L12 4.6Z" fill="#10b981" />

      {/* Subtle ornaments */}
      <circle cx="9.6" cy="16.4" r="1.05" fill="#ef4444" />
      <circle cx="14.5" cy="16.1" r="0.95" fill="#facc15" />
      <circle cx="12.2" cy="12.4" r="0.9" fill="#ef4444" />
      <circle cx="10.4" cy="9.4" r="0.75" fill="#fef08a" />
      <circle cx="14.2" cy="11.2" r="0.75" fill="#e0f2fe" />

      {/* Golden top star */}
      <path
        d="M12 1.2L12.75 3.05L14.75 3.15L13.2 4.4L13.7 6.35L12 5.25L10.3 6.35L10.8 4.4L9.25 3.15L11.25 3.05L12 1.2Z"
        fill="#facc15"
      />
    </svg>
  );
}
