import type { SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement>

export function SearchIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}><circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.8"/><path d="m16 16 4.3 4.3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
}

export function ServicesIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}><path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/><circle cx="7" cy="6.5" r="1" fill="currentColor"/><circle cx="7" cy="12" r="1" fill="currentColor"/><circle cx="7" cy="17.5" r="1" fill="currentColor"/></svg>
}

export function SettingsIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}><path d="M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z" stroke="currentColor" strokeWidth="1.7"/><path d="m19.5 13.9 1-1.9-1-1.9-2.1-.4a5.6 5.6 0 0 0-.7-1.2l.5-2-1.9-1.1-1.7 1.2a5.7 5.7 0 0 0-1.4-.1L10.7 5 8.8 6.1l.2 2.1a5.5 5.5 0 0 0-1 1l-2.1-.1-1 1.9 1.1 1.8a5.8 5.8 0 0 0 .1 1.4l-1.2 1.7 1.1 1.9 2.1-.2a5.5 5.5 0 0 0 1 .9l-.1 2.1 1.9 1 1.8-1.1a5.7 5.7 0 0 0 1.4-.1l1.7 1.2 1.9-1.1-.2-2.1a5.5 5.5 0 0 0 .9-1l2.1.1 1-1.9-1.1-1.8a5.8 5.8 0 0 0 .1-1.2Z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" transform="translate(-2 -2) scale(1.08)"/></svg>
}

export function CloseIcon(props: IconProps) {
  return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>
}

export function PauseIcon({ paused, ...props }: IconProps & { paused: boolean }) {
  return paused ? <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}><path d="m9 6 9 6-9 6V6Z" fill="currentColor"/></svg> : <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}><path d="M8 6v12M16 6v12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/></svg>
}

export function FeedIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <circle cx="9.2" cy="5.8" r="1.4" fill="currentColor" />
      <circle cx="14.5" cy="7.2" r="1.2" fill="currentColor" />
      <circle cx="11.6" cy="10.4" r="1.35" fill="currentColor" />
      <circle cx="7.4" cy="11.2" r="1.05" fill="currentColor" />
      <circle cx="15.8" cy="11.8" r="1.15" fill="currentColor" />
      <path d="M4.2 16.4c1.6-1 3.2-1 4.8 0s3.2 1 4.8 0 3.2-1 6 0" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      <path d="M6.4 19.6c1.4-.7 2.8-.7 4.2 0s2.8.7 4.2 0 1.8-.5 2.8-.2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".72" />
    </svg>
  )
}

export function FishIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M16.5 12c-2.2-3.4-5.7-4.8-9.2-3.4-1.5.6-2.7 1.8-3.6 3.4.9 1.6 2.1 2.8 3.6 3.4 3.5 1.4 7 0 9.2-3.4Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M16.2 12l4-3.3v6.6l-4-3.3Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="8.2" cy="11.2" r="1" fill="currentColor" />
    </svg>
  )
}

export function CameraIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.9l1.2-1.7a1.5 1.5 0 0 1 1.2-.6h2.4a1.5 1.5 0 0 1 1.2.6L15.6 6h1.9A2.5 2.5 0 0 1 20 8.5V17a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17V8.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="12" cy="12.5" r="3.4" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

export function EyeIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M2.6 12S6.2 6.5 12 6.5 21.4 12 21.4 12 17.8 17.5 12 17.5 2.6 12 2.6 12Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.7" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

export function ViewfinderIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M4.5 9V6.5a2 2 0 0 1 2-2H9M15 4.5h2.5a2 2 0 0 1 2 2V9M19.5 15v2.5a2 2 0 0 1-2 2H15M9 19.5H6.5a2 2 0 0 1-2-2V15" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

export function CompassIcon(props: IconProps) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <circle cx="12" cy="12" r="8.4" stroke="currentColor" strokeWidth="1.7" />
      <path d="m15.4 8.6-2.2 5.2-4.6 1.6 2.2-5.2 4.6-1.6Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="1" fill="currentColor" />
    </svg>
  )
}

export function SoundIcon({ enabled, ...props }: IconProps & { enabled: boolean }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <path d="M4.5 9.5h3.2l4.3-3.6v12.2l-4.3-3.6H4.5a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      {enabled ? (
        <>
          <path d="M15.3 9.2a4 4 0 0 1 0 5.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
          <path d="M17.9 6.7a7.5 7.5 0 0 1 0 10.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" opacity=".78" />
        </>
      ) : (
        <path d="m15.6 9.5 4.4 5m0-5-4.4 5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      )}
    </svg>
  )
}
