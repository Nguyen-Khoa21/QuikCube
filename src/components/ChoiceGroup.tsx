type Option<T extends string> = { value: T; label: string }

type ChoiceGroupProps<T extends string> = {
  legend: string
  name: string
  options: readonly Option<T>[]
  value: T
  onChange: (value: T) => void
}

/** Radio buttons styled as chunky chips. Native inputs keep keyboard and screen-reader support. */
export function ChoiceGroup<T extends string>({ legend, name, options, value, onChange }: ChoiceGroupProps<T>) {
  return (
    <fieldset className="mt-8">
      <legend className="font-heading text-xl font-bold">{legend}</legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value}>
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="peer sr-only"
            />
            <span className="flex min-h-11 items-center rounded-button border-[2.5px] border-ink bg-surface px-4 font-bold peer-checked:bg-accent peer-checked:text-on-accent peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-focus">
              {o.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
