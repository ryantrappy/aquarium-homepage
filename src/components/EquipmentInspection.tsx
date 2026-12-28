import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { EQUIPMENT_KINDS, EQUIPMENT_SETTINGS, type EquipmentKind, type EquipmentReadouts } from '../lib/equipment-inspection'
import type { AquariumController } from '../rendering/scene/aquarium'
import { CloseIcon } from './Icons'

export type OpenEquipmentSettings = (kind: EquipmentKind, trigger: HTMLButtonElement | null) => void

type EquipmentInspectionProps = {
  controller: AquariumController | undefined
  readouts: EquipmentReadouts
  disabled?: boolean
  onOpenSettings: OpenEquipmentSettings
  onInspect: () => void
}

type Position = { x: number; y: number; top: number }

export function EquipmentInspection({ controller, readouts, disabled = false, onOpenSettings, onInspect }: EquipmentInspectionProps) {
  const panelId = useId()
  const headingId = useId()
  const panel = useRef<HTMLElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const triggers = useRef(new Map<EquipmentKind, HTMLButtonElement>())
  const [visible, setVisible] = useState<readonly EquipmentKind[]>([])
  const [kind, setKind] = useState<EquipmentKind>()
  const [position, setPosition] = useState<Position>()
  const details = kind && !disabled ? readouts[kind] : undefined
  const readoutsRef = useRef(readouts)
  const onInspectRef = useRef(onInspect)
  readoutsRef.current = readouts
  onInspectRef.current = onInspect

  function locate(next: EquipmentKind) {
    const target = controller?.getEquipmentBounds?.(next)
    if (!target) return
    return {
      x: Math.round(target.x + target.width / 2),
      y: Math.round(target.y + target.height / 2),
      top: Math.round(target.y),
    }
  }

  function open(next: EquipmentKind) {
    const point = locate(next)
    if (!readoutsRef.current[next] || !point) return
    onInspectRef.current()
    setPosition(point)
    setKind(next)
  }

  function close(restoreFocus: boolean) {
    if (restoreFocus && kind) triggers.current.get(kind)?.focus({ preventScroll: true })
    setKind(undefined)
  }

  useLayoutEffect(() => {
    if (disabled) return
    const sync = () => {
      const next = EQUIPMENT_KINDS.filter(candidate => controller?.getEquipmentBounds?.(candidate))
      setVisible(previous => previous.length === next.length && previous.every((kind, index) => kind === next[index]) ? previous : next)
    }
    sync()
    const interval = window.setInterval(sync, 180)
    return () => window.clearInterval(interval)
  }, [controller, disabled])

  useEffect(() => {
    if (disabled) return
    controller?.onEquipmentTap?.(open)
    return () => controller?.onEquipmentTap?.()
  }, [controller, disabled])

  useLayoutEffect(() => {
    if (!kind || !details) return
    heading.current?.focus({ preventScroll: true })
    controller?.setInspectedEquipment?.(kind)
    return () => controller?.setInspectedEquipment?.()
  }, [controller, kind, Boolean(details)])

  useEffect(() => {
    if (!kind) return
    if (!details) {
      setKind(undefined)
      return
    }
    const interval = window.setInterval(() => {
      const next = locate(kind)
      if (next) setPosition(previous => previous?.x === next.x && previous.y === next.y && previous.top === next.top ? previous : next)
      else setKind(undefined)
    }, 110)
    function dismissOnEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      event.stopPropagation()
      close(true)
    }
    function dismissOnOutsidePointer(event: PointerEvent) {
      if (!(event.target instanceof Element) || panel.current?.contains(event.target) || event.target.closest('.equipment-focus-controls')) return
      close(false)
    }
    document.addEventListener('keydown', dismissOnEscape, true)
    document.addEventListener('pointerdown', dismissOnOutsidePointer, true)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('keydown', dismissOnEscape, true)
      document.removeEventListener('pointerdown', dismissOnOutsidePointer, true)
    }
  }, [controller, kind, Boolean(details)])

  return (
    <>
      <div className="equipment-focus-controls" role="group" aria-label="Aquarium equipment" inert={disabled || undefined}>
        {visible.filter(candidate => readouts[candidate]).map(candidate => (
          <button
            key={candidate}
            type="button"
            className="quiet-button"
            ref={node => { if (node) triggers.current.set(candidate, node); else triggers.current.delete(candidate) }}
            aria-label={`Inspect ${EQUIPMENT_SETTINGS[candidate].name.toLowerCase()}`}
            aria-haspopup="dialog"
            aria-controls={kind === candidate ? panelId : undefined}
            aria-expanded={kind === candidate}
            onClick={() => open(candidate)}
          >
            {EQUIPMENT_SETTINGS[candidate].name}
          </button>
        ))}
      </div>
      {kind && details && position && (
        <section
          ref={panel}
          className="equipment-inspection"
          id={panelId}
          data-equipment={kind}
          data-above={kind === 'reservoir' && position.top >= 210 || undefined}
          role="dialog"
          aria-labelledby={headingId}
          style={{
            '--equipment-x': `${position.x}px`,
            '--equipment-y': `${position.y}px`,
            '--equipment-top': `${position.top}px`,
          } as CSSProperties}
        >
          <header>
            <div>
              <h3 ref={heading} tabIndex={-1} id={headingId}>{EQUIPMENT_SETTINGS[kind].name}</h3>
              <small>{details.status}</small>
            </div>
            <button type="button" className="icon-button" aria-label="Close equipment inspection" onClick={() => close(true)}><CloseIcon /></button>
          </header>
          <dl>
            {details.rows.map(({ label, value }, index) => (
              <div key={index}><dt>{label}</dt><dd>{value}</dd></div>
            ))}
          </dl>
          {details.observedAt && (
            <p>Measured <time dateTime={details.observedAt}>{new Date(details.observedAt).toLocaleString()}</time></p>
          )}
          {details.message && <p>{details.message}</p>}
          <button type="button" className="quiet-button" onClick={() => {
            onOpenSettings(kind, triggers.current.get(kind) ?? null)
            close(false)
          }}>Equipment settings</button>
        </section>
      )}
    </>
  )
}
