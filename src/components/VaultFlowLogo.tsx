import React from "react";

export function VaultFlowLogo({
  className = "w-10 h-10",
}: {
  className?: string;
}) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 128 128"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="128" height="128" rx="64" fill="#11131A" />
      <circle
        cx="64"
        cy="64"
        r="38"
        stroke="#4C6EF5"
        strokeWidth="11"
        strokeDasharray="172 68"
        strokeLinecap="round"
      />
      <circle cx="96" cy="40" r="7" fill="#91A7FF" />
      <text
        x="64"
        y="76"
        textAnchor="middle"
        fill="#91A7FF"
        fontFamily="var(--font-jakarta), 'Google Sans', Roboto, system-ui, sans-serif"
        fontSize="38"
        fontWeight="700"
      >
        ₹
      </text>
    </svg>
  );
}
