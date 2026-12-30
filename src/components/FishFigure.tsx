import type { HabitatDisplaySpecies } from '../lib/habitat-species'

type FishFigureProps = { fish: Pick<HabitatDisplaySpecies, 'id' | 'thumbnail'>; className?: string }

export function FishFigure({ fish, className = '' }: FishFigureProps) {
  return <img className={`fish-figure fish-${fish.id} ${className}`} src={fish.thumbnail} alt="" draggable={false} />
}
