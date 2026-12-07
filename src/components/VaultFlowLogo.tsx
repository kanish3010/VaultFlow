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
      <rect width="128" height="128" rx="64" fill="#FFFFFF" />
      <circle
        cx="64"
        cy="64"
        r="38"
        stroke="#4285F4"
        strokeWidth="11"
        strokeDasharray="82 158"
        strokeDashoffset="15"
        strokeLinecap="round"
      />
      <circle
        cx="64"
        cy="64"
        r="38"
        stroke="#34A853"
        strokeWidth="11"
        strokeDasharray="60 180"
        strokeDashoffset="-78"
        strokeLinecap="round"
      />
      <circle
        cx="64"
        cy="64"
        r="38"
        stroke="#FBBC04"
        strokeWidth="11"
        strokeDasharray="44 196"
        strokeDashoffset="-149"
        strokeLinecap="round"
      />
      <circle
        cx="64"
        cy="64"
        r="38"
        stroke="#EA4335"
        strokeWidth="11"
        strokeDasharray="34 206"
        strokeDashoffset="-202"
        strokeLinecap="round"
      />
      <text
        x="64"
        y="76"
        textAnchor="middle"
        fill="#1A73E8"
        fontFamily="var(--font-jakarta), 'Google Sans', Roboto, system-ui, sans-serif"
        fontSize="38"
        fontWeight="700"
      >
        ₹
      </text>
    </svg>
  );
}
