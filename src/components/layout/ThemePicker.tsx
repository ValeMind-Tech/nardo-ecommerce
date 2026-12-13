"use client";

import { useEffect, useRef } from "react";
import { Check, Monitor, Moon, Sun } from "lucide-react";

const themes = [
  { id: "auto", label: "Sistema", icon: Monitor },
  { id: "night", label: "Noite", icon: Moon },
  { id: "mist", label: "Névoa", icon: Sun },
] as const;

export function ThemePicker({ selected, setSelected }: { selected: string; setSelected: (id: string) => void }) {
  const root = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (root.current && !root.current.contains(e.target as Node)) root.current.open = false;
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, []);
  function close() {
    root.current!.open = false;
    root.current!.querySelector("summary")?.focus();
  }
  const current = themes.find(t => t.id === selected) ?? themes[0];
  return (
    <details ref={root} className="theme-picker" onKeyDown={e => { if (e.key === "Escape") close(); }}>
      <summary aria-label={`Aparência: ${current.label}`} title="Escolher aparência">
        <span className="theme-switch" data-mode={current.id} aria-hidden="true">
          <span className="theme-thumb">
            <current.icon size={11} strokeWidth={2.5} />
          </span>
        </span>
      </summary>
      <div>
        {themes.map(({ id, icon: Icon, label }) => (
          <button key={id} aria-pressed={selected === id} onClick={() => {
            document.documentElement.dataset.theme = id;
            try { localStorage.setItem("nv-theme", id); } catch {}
            setSelected(id);
            close();
          }}>
            <Icon size={18} />{label}{id === selected && <Check className="ml-auto" size={16} />}
          </button>
        ))}
      </div>
    </details>
  );
}
