import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

const baseProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

export function BrandIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg
      {...baseProps}
      strokeWidth={2}
      strokeLinecap="square"
      strokeLinejoin="miter"
      className={className}
      {...props}
    >
      <path d="M4 20h10" />
      <path d="M7 20v-4l4-5 5-4 3 3" />
      <circle cx="11" cy="11" r="2" fill="currentColor" />
      <circle cx="16" cy="7" r="1.5" />
      <path d="M18 11l3-1-1-3" />
    </svg>
  )
}

export function PlayIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <polygon points="6 4 20 12 6 20 6 4" />
    </svg>
  )
}

export function CameraIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  )
}

export function BookIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
    </svg>
  )
}

export function LayersIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
    </svg>
  )
}

export function WifiIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2} className={className} {...props}>
      <path d="M5 12.55a11 11 0 0 1 14.08 0" />
      <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
      <line x1="12" y1="20" x2="12.01" y2="20" />
    </svg>
  )
}

export function UserIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}

export function ChevronDownIcon({ className = 'w-3.5 h-3.5', ...props }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2} className={className} {...props}>
      <polyline points="6 9 12 15 18 9" />
    </svg>
  )
}

export function FolderIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z" />
    </svg>
  )
}

export function CubeIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  )
}

export function BoxIcon({ className = 'w-5 h-5', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
      <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
      <line x1="12" y1="22.08" x2="12" y2="12" />
    </svg>
  )
}

export function SparkleIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className} {...props}>
      <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8L12 2z" />
    </svg>
  )
}

export function SendIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2} className={className} {...props}>
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  )
}

export function SearchIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2} className={className} {...props}>
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

export function ResetIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5" />
    </svg>
  )
}

export function RulerIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z" />
      <path d="m14.5 12.5 2-2" />
      <path d="m11.5 9.5 2-2" />
      <path d="m8.5 6.5 2-2" />
      <path d="m17.5 15.5 2-2" />
    </svg>
  )
}

export function CloseIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2} className={className} {...props}>
      <path d="M18 6 6 18M6 6l12 12" />
    </svg>
  )
}

export function CheckIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} strokeWidth={2.2} className={className} {...props}>
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}

export function TargetIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4" />
      <line x1="12" y1="2" x2="12" y2="5" />
      <line x1="12" y1="19" x2="12" y2="22" />
      <line x1="2" y1="12" x2="5" y2="12" />
      <line x1="19" y1="12" x2="22" y2="12" />
    </svg>
  )
}

export function AlertIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  )
}

export function EyeIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

export function VrIcon({ className = 'w-4 h-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <rect x="2" y="6" width="20" height="12" rx="3" />
      <path d="M8 18c1.2-2.2 2.4-3 4-3s2.8.8 4 3" />
      <circle cx="8" cy="12" r="1.5" />
      <circle cx="16" cy="12" r="1.5" />
    </svg>
  )
}
