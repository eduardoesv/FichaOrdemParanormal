import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface CompactSelectOption {
  value: string;
  label: string;
}

interface CompactSelectProps {
  value: string;
  options: CompactSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  buttonClassName?: string;
}

export function CompactSelect({
  value,
  options,
  onChange,
  disabled = false,
  className = '',
  buttonClassName,
}: CompactSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  const selected = options.find((o) => o.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLButtonElement>(
      '[data-selected="true"]'
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [open]);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (!disabled) setOpen((v) => !v);
        }}
        className={
          buttonClassName
            ? `flex items-center justify-between px-2 transition disabled:opacity-60 ${buttonClassName}`
            : 'font-mono-code flex w-full items-center justify-between rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-bold text-white outline-none transition hover:border-purple-500/70 focus:border-purple-500 disabled:opacity-60'
        }
      >
        <span>{selected?.label ?? value}</span>
        <ChevronDown
          className={`h-4 w-4 text-zinc-400 transition-transform ${
            open ? 'rotate-180 text-purple-400' : ''
          }`}
        />
      </button>

      {open && (
        <div
          ref={listRef}
          className="absolute left-0 right-0 z-40 mt-1 max-h-[198px] overflow-y-auto rounded-lg border border-zinc-700 bg-[#18181d] py-1 shadow-2xl"
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                data-selected={isSelected ? 'true' : undefined}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`font-mono-code flex h-9 w-full items-center justify-center px-3 text-sm font-bold transition ${
                  isSelected
                    ? 'bg-purple-600/25 text-purple-300'
                    : 'text-zinc-200 hover:bg-zinc-800 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
