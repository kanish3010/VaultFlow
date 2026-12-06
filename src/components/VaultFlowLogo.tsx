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
      <rect width="128" height="128" rx="64" fill="#4E4F4C" />
      <circle
        cx="64"
        cy="64"
        r="38"
        stroke="#E8B97E"
        strokeWidth="11"
        strokeDasharray="172 68"
        strokeLinecap="round"
      />
      <circle cx="96" cy="40" r="7" fill="#F7E3C2" />
      <text
        x="64"
        y="76"
        textAnchor="middle"
        fill="#FFFFFF"
        fontFamily="var(--font-jakarta), 'Google Sans', Roboto, system-ui, sans-serif"
        fontSize="38"
        fontWeight="700"
      >
        ₹
      </text>
    </svg>
  );
}
