import React from 'react'

const Logo = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
    <rect x="3" y="3" width="26" height="23" rx="11" fill="currentColor" />
    <path d="M8 22l-3 8 10-4z" fill="currentColor" />
    <g className="logo-dots">
      <rect x="8" y="10" width="16" height="9" rx="4.5" />
    </g>
    <g fill="currentColor">
      <circle cx="13" cy="14.5" r="1.8" />
      <circle cx="19" cy="14.5" r="1.8" />
    </g>
  </svg>
)

export default Logo
