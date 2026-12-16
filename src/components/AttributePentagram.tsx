import { Check, Pencil } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AgentAttributes, AttributeKey } from '../types';

interface AttributePentagramProps {
  attributes: AgentAttributes;
  readOnly?: boolean;
  variant?: 'light' | 'dark';
  onChange: (next: AgentAttributes) => void;
  onRollAttribute: (key: AttributeKey, label: string, value: number) => void;
}

const NODES: Array<{
  key: AttributeKey;
  short: string;
  full: string;
  leftPct: number;
  topPct: number;
  valueTopPct: number;
}> = [
  { key: 'agi', short: 'AGI', full: 'AGILIDADE', leftPct: 50, topPct: 21.2, valueTopPct: 16.5 },
  { key: 'for', short: 'FOR', full: 'FORÇA', leftPct: 19.4, topPct: 43.2, valueTopPct: 38.5 },
  { key: 'int', short: 'INT', full: 'INTELECTO', leftPct: 80.6, topPct: 43.2, valueTopPct: 38.5 },
  { key: 'pre', short: 'PRE', full: 'PRESENÇA', leftPct: 29.1, topPct: 79.4, valueTopPct: 74.8 },
  { key: 'vig', short: 'VIG', full: 'VIGOR', leftPct: 70.9, topPct: 79.4, valueTopPct: 74.8 },
];

export function AttributePentagram({
  attributes,
  readOnly = false,
  variant,
  onChange,
  onRollAttribute,
}: AttributePentagramProps) {
  const [editing, setEditing] = useState(false);
  const [docTheme, setDocTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.dataset.dossierTheme === 'dark' ? 'dark' : 'light'
  );

  useEffect(() => {
    const obs = new MutationObserver(() => {
      setDocTheme(
        document.documentElement.dataset.dossierTheme === 'dark' ? 'dark' : 'light'
      );
    });
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-dossier-theme'],
    });
    return () => obs.disconnect();
  }, []);

  const handleUpdate = (key: AttributeKey, raw: string) => {
    const val = Math.max(-5, Math.min(10, Number(raw) || 0));
    onChange({ ...attributes, [key]: val });
  };

  const activeVariant = variant ?? docTheme;
  const isLight = activeVariant === 'light';
  const imgSrc = isLight ? '/pentagram-light.png' : '/pentagram-dark.png';

  return (
    <div className="relative mx-auto aspect-square w-full max-w-[290px] select-none">
      {!readOnly && (
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          title={editing ? 'Concluir edição de atributos' : 'Editar atributos'}
          className={`absolute right-0 top-0 z-20 border p-1.5 transition ${
            isLight
              ? 'border-[#1e1b18] bg-[#f2eadc]/90 text-[#1b1916] hover:bg-[#1b1916] hover:text-[#f2eadc]'
              : 'border-[#575046] bg-[#1c1916]/90 text-[#ece5d8] hover:border-[#dc2626] hover:text-white'
          }`}
        >
          {editing ? (
            <Check className="h-4 w-4 text-emerald-700" />
          ) : (
            <Pencil className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      <img
        src={imgSrc}
        alt="Pentagrama de Atributos"
        draggable={false}
        className="pointer-events-none block h-full w-full object-contain"
      />

      {NODES.map((node) => {
        const val = attributes[node.key];
        return editing ? (
          <div
            key={node.key}
            style={{ left: `${node.leftPct}%`, top: `${node.valueTopPct}%` }}
            className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
          >
            <input
              type="number"
              min={-5}
              max={10}
              value={val}
              onChange={(e) => handleUpdate(node.key, e.target.value)}
              className={`w-12 border-b-2 bg-transparent text-center font-mono text-2xl font-bold outline-none ${
                isLight
                  ? 'border-[#991b1b] text-[#1b1916]'
                  : 'border-[#dc2626] text-[#f5efe4]'
              }`}
            />
          </div>
        ) : (
          <button
            key={node.key}
            type="button"
            onClick={() => onRollAttribute(node.key, node.full, val)}
            title={`Rolar teste de ${node.full} (${val}d20)`}
            style={{ left: `${node.leftPct}%`, top: `${node.topPct}%` }}
            className="group absolute z-10 h-[24%] w-[24%] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-transparent transition hover:scale-105 focus:outline-none"
          >
            <span
              className={`absolute left-1/2 top-[12%] -translate-x-1/2 font-mono text-[26px] font-bold leading-none transition ${
                isLight
                  ? 'text-[#1b1916] group-hover:text-[#991b1b]'
                  : 'text-[#f5efe4] group-hover:text-[#f87171]'
              }`}
            >
              {val}
            </span>
          </button>
        );
      })}
    </div>
  );
}
