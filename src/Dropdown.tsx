import { useId, useState, type KeyboardEvent } from "react";

export interface Choice<T> { value: T; name: string; detail: string }
interface Props<T> { label: string; choices: Choice<T>[]; value: T; onChange: (v: T) => void; disabled: boolean; opensUp: boolean }

export default function Dropdown<T extends string | number>({ label, choices, value, onChange, disabled, opensUp }: Props<T>) {
  const id = useId();
  const chosen = Math.max(0, choices.findIndex((c) => c.value === value));
  const [active, setActive] = useState<number | null>(null);
  const open = active !== null;

  function choose(i: number) {
    const c = choices.at(i) ?? null;
    if (c !== null) onChange(c.value);
    setActive(null);
  }
  function press(e: KeyboardEvent) {
    const down = e.key === "ArrowDown", up = e.key === "ArrowUp";
    if (down || up) {
      e.preventDefault();
      setActive(active === null ? chosen : (active + (down ? 1 : choices.length - 1)) % choices.length);
    } else if (active !== null && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      choose(active);
    } else if (e.key === "Escape") setActive(null);
  }

  return (
    <div className={`dd${opensUp ? " up" : ""}`} onBlur={() => setActive(null)}>
      <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={id} aria-label={label} disabled={disabled}
        {...(open && { "aria-activedescendant": `${id}-${active}` })} onClick={() => setActive(open ? null : chosen)} onKeyDown={press}>{choices[chosen].name}</button>
      {open && (
        <ul id={id} role="listbox" aria-label={label} onPointerDown={(e) => e.preventDefault()}>
          {choices.map((c, i) => (
            <li key={c.value} id={`${id}-${i}`} role="option" aria-selected={i === chosen} className={i === active ? "at" : ""} onPointerEnter={() => setActive(i)} onClick={() => choose(i)}>{c.name}<small>{c.detail}</small></li>
          ))}
        </ul>
      )}
    </div>
  );
}
