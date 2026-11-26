import { MapPin } from 'lucide-react'
import { huntingStep, itemName, pairingHint, type HuntItem, type HuntTarget } from './huntTarget'
import type { CharmId } from './charmVault'
import type { SpoilId } from './spoils'

export type HuntMarkProps = {
  target: HuntTarget
  onMark: (id: HuntTarget) => void
  charm: CharmId | null
  trophy: SpoilId | null
  owned: readonly SpoilId[]
}

export function HuntMark({ id, target, onMark, charm, trophy, owned }: HuntMarkProps & { id: HuntItem }) {
  const tracked = id === target
  return <>
    <button type="button" className="ew-hunt-mark" aria-pressed={tracked}
      aria-label={(tracked ? '取消追踪' : '追踪') + itemName(id)} onClick={() => onMark(tracked ? null : id)}>
      <MapPin size={14} aria-hidden="true"/>{tracked ? '取消追踪' : '追踪此物'}
    </button>
    {tracked && <div className="ew-hunt-note" role="status">
      <strong>{huntingStep(id, owned)}</strong><p>{pairingHint(id, charm, trophy)}</p>
    </div>}
  </>
}
