import React from 'react'

/**
 * Architectural N logo mark from the provided image:
 * Left vertical pillar, center angled diagonal blade, right vertical pillar.
 */
export function BrandMark({ className = 'h-6 w-6', inverted = false }) {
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
  student: (
    <>
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
      <path d="M6 12v5c0 2 2.7 3.5 6 3.5s6-1.5 6-3.5v-5" />
    </>
  ),
  teacher: (
    <>
      <rect width="18" height="12" x="3" y="3" rx="2" />
      <path d="M9 15v2m6-2v2m-9 4h12" />
      <circle cx="9" cy="8" r="1.5" />
      <path d="M12 9h3" />
    </>
  ),
  check: <path d="M20 6 9 17l-5-5" />,
  play: <polygon points="6 3 20 12 6 21 6 3" />,
  user: (
    <>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </>
  ),
  chevronDown: <polyline points="6 9 12 15 18 9" />,
  spinner: (
    <>
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14M5 12h14" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.35-4.35" />
    </>
  ),
  copy: (
    <>
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </>
  ),
  settings: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </>
  ),
  chart: (
    <>
      <path d="M3 3v18h18" />
      <path d="m19 9-5 5-4-4-3 3" />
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

/**
 * Deterministic identicon avatar generated from email / user ID.
 */
export function UserIdenticon({ seed = 'user', size = 32, className = '' }) {
  let hash = 0
  for (let i = 0; i < seed.length; i++) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash)
  }

  // Restrained architectural palette
  const colors = ['#38bdf8', '#818cf8', '#34d399', '#fbbf24', '#f472b6', '#a78bfa']
  const color1 = colors[Math.abs(hash) % colors.length]
  const color2 = colors[Math.abs(hash >> 3) % colors.length]

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative overflow-hidden rounded-full border border-[rgba(237,237,237,0.12)] bg-[#11141c] flex items-center justify-center shrink-0 ${className}`}
    >
      <svg viewBox="0 0 32 32" className="w-full h-full">
        <circle cx="16" cy="16" r="16" fill="#141722" />
        <circle
          cx={10 + (Math.abs(hash) % 12)}
          cy={10 + (Math.abs(hash >> 2) % 12)}
          r="8"
          fill={color1}
          opacity="0.3"
        />
        <circle
          cx={16 + (Math.abs(hash >> 4) % 10)}
          cy={16 + (Math.abs(hash >> 6) % 10)}
          r="6"
          fill={color2}
          opacity="0.4"
        />
        <rect
          x="12"
          y="12"
          width="8"
          height="8"
          transform={`rotate(${Math.abs(hash) % 45} 16 16)`}
          fill={color1}
          opacity="0.75"
        />
      </svg>
    </div>
  )
}

export function Brand({ large = false }) {
  return (
    <a href="/" className="inline-flex items-center gap-3.5" aria-label="Nudge home">
      <span className={`flex ${large ? 'h-11 w-11' : 'h-9 w-9'} items-center justify-center rounded-xl border border-[rgba(238,240,245,0.08)] bg-[#11141c]`}>
        <BrandMark className={large ? 'h-6 w-6' : 'h-5 w-5'} />
      </span>
      <span className={`${large ? 'text-xl' : 'text-sm'} font-semibold tracking-tight text-[#eef0f5]`}>
        Nudge
      </span>
    </a>
  )
}
