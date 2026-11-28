import React from 'react'

/**
 * Architectural N logo mark from the provided image:
 * Left vertical pillar, center angled diagonal blade, right vertical pillar.
 */
export function BrandMark({ className = 'h-5 w-5', inverted = false }) {
  const fill = inverted ? '#0b0d12' : '#ffffff'
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="14" y="20" width="22" height="68" fill={fill} />
      <polygon points="38,20 62,49 62,81 38,51" fill={fill} />
      <rect x="64" y="12" width="22" height="68" fill={fill} />
    </svg>
  )
}

const iconPaths = {
  arrowRight: <path d="M5 12h14m-6-6 6 6-6 6" />,
  alert: (
    <>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </>
  ),
  book: (
    <>
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
      <path d="M6 6h10" />
      <path d="M6 10h10" />
    </>
  ),
  folder: (
    <>
      <path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z" />
    </>
  ),
}

export function Icon({ name, className = 'h-4 w-4' }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {iconPaths[name] || null}
    </svg>
  )
}

export function Brand() {
  return (
    <a href="/" className="inline-flex items-center gap-3" aria-label="Nudge home">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[rgba(238,240,245,0.08)] bg-[#11141c]">
        <BrandMark className="h-4 w-4" />
      </span>
      <span className="text-sm font-semibold tracking-tight text-[#eef0f5]">
        Nudge
      </span>
    </a>
  )
}
