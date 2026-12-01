"use client";

export function BugMaffiaMark({ className = "h-10 w-10", title }) {
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : "presentation"}
      aria-label={title}
      aria-hidden={title ? undefined : "true"}
    >
      <defs>
        <linearGradient id="bugmaffia-purple" x1="8" y1="8" x2="56" y2="56">
          <stop stopColor="#a78bfa" />
          <stop offset="1" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id="bugmaffia-green" x1="18" y1="18" x2="48" y2="48">
          <stop stopColor="#86efac" />
          <stop offset="1" stopColor="#22c55e" />
        </linearGradient>
      </defs>
      <path
        d="M21 21h22l-3-13H24l-3 13Z"
        fill="#111827"
        stroke="#d8b4fe"
        strokeWidth="2"
      />
      <path d="M18 19h28l-3 6H21l-3-6Z" fill="#7c3aed" />
      <ellipse cx="32" cy="38" rx="16" ry="18" fill="url(#bugmaffia-green)" />
      <ellipse cx="32" cy="38" rx="10" ry="16" fill="url(#bugmaffia-purple)" opacity=".78" />
      <path d="M32 23v31M22 35c5 2 15 2 20 0M21 45c6 2 16 2 22 0" fill="none" stroke="#0f172a" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M22 31h9v7h-9zM33 31h9v7h-9z" fill="#111827" />
      <path d="M25 34h3M36 34h3" stroke="#86efac" strokeWidth="2" strokeLinecap="round" />
      <path d="M18 38l-8-5M18 44l-9 2M46 38l8-5M46 44l9 2" fill="none" stroke="#86efac" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="32" cy="39" r="2" fill="#86efac" />
    </svg>
  );
}
