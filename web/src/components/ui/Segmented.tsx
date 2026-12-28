export interface Choice<T extends string> {
  value: T
  label: string
  count?: number
}

export function Segmented<T extends string>({
  label,
  choices,
  chosen,
  onChoose,
  small = false,
}: {
  label: string
  choices: Choice<T>[]
  chosen: T
  onChoose: (value: T) => void
  small?: boolean
}) {
  return (
    <div className={small ? 'seg small' : 'seg'} role="group" aria-label={label}>
      {choices.map(choice => (
        <button
          key={choice.value}
          type="button"
          aria-pressed={choice.value === chosen}
          onClick={() => onChoose(choice.value)}
        >
          {choice.label}
          {choice.count !== undefined && <span className="cnt">{choice.count}</span>}
        </button>
      ))}
    </div>
  )
}
