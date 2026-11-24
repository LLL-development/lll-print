import { ChevronDown } from 'lucide-react'

import type { CatalogueOption } from '../../lib/types'

/** A drop-down of catalogue options, in the board's square box. */
export default function OptionSelect({
  id,
  label,
  options,
  chosen,
  nothingChosen,
  disabled = false,
  onChange,
}: {
  id?: string
  /** For a box with no visible label, such as the collar on one row. */
  label?: string
  options: CatalogueOption[]
  chosen: number | null
  nothingChosen?: string
  disabled?: boolean
  onChange: (id: number | null) => void
}) {
  return (
    <span className="sel">
      <select
        id={id}
        aria-label={label}
        value={chosen ?? ''}
        disabled={disabled}
        onChange={event => onChange(event.target.value === '' ? null : Number(event.target.value))}
      >
        {nothingChosen !== undefined && <option value="">{nothingChosen}</option>}
        {options.map(option => (
          <option key={option.id} value={option.id}>{option.name}</option>
        ))}
      </select>
      <ChevronDown size={14} strokeWidth={2.2} aria-hidden="true" />
    </span>
  )
}
