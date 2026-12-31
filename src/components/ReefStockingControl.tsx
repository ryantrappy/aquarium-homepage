import { useId } from 'react'
import type { ReefStocking } from '../lib/reef-stocking'

type Props = {
  mode: ReefStocking
  onChange: (mode: ReefStocking) => void
}

export function ReefStockingControl({ mode, onChange }: Props) {
  const id = useId()
  return (
    <div className="reef-stocking-field">
      <label htmlFor={id}>Reef fish mode</label>
      <select
        id={id}
        value={mode}
        aria-describedby={id + '-summary'}
        onChange={event => onChange(event.target.value as ReefStocking)}
      >
        <option value="normal">Normal</option>
        <option value="clown">Oops all clownfish</option>
        <option value="nemo">Nemo mode</option>
      </select>
      <p id={id + '-summary'} className="habitat-settings-summary">
        {mode === 'normal' && 'Change the fish on this device without editing your saved links.'}
        {mode === 'clown' && 'Each tank resident becomes a clownfish. Choose Normal to bring everyone back.'}
        {mode === 'nemo' && 'Only the six fish species from the dentist’s tank swim here. Extra links stay in Services. Choose Normal to restore your tank.'}
      </p>
    </div>
  )
}
