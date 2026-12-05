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
      <path
        d="M23 18 20 8h24l-3 10"
        fill="#22231f"
        stroke="#e8b65b"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M17 19h30l-3 6H20l-3-6Z" fill="#e8b65b" />
      <ellipse cx="32" cy="39" rx="15" ry="17" fill="#d99b42" />
      <path d="M32 24v30M21 39h22" fill="none" stroke="#60451f" strokeWidth="2" />
      <path d="M21 32h10v8H21zM33 32h10v8H33z" fill="#24231f" />
      <path d="M24 35h4M36 35h4" stroke="#f0c879" strokeWidth="1.5" strokeLinecap="round" />
      <path d="m18 37-8-4m8 11-8 2m36-9 8-4m-8 11 8 2" fill="none" stroke="#d99b42" strokeWidth="2.5" strokeLinecap="round" />
      <path d="m25 51-4 6m18-6 4 6" fill="none" stroke="#d99b42" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
