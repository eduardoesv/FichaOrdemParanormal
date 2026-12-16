import { Check, Pencil } from 'lucide-react';
import { useState } from 'react';
import type { AgentAttributes, AttributeKey } from '../types';

interface AttributePentagramProps {
  attributes: AgentAttributes;
  readOnly?: boolean;
  onChange: (next: AgentAttributes) => void;
  onRollAttribute: (key: AttributeKey, label: string, value: number) => void;
}

const NODES: Array<{
  key: AttributeKey;
  short: string;
  full: string;
  cx: number;
  cy: number;
}> = [
  { key: 'agi', short: 'AGI', full: 'AGILIDADE', cx: 140, cy: 46 },
  { key: 'for', short: 'FOR', full: 'FORÇA', cx: 48, cy: 114 },
  { key: 'int', short: 'INT', full: 'INTELECTO', cx: 232, cy: 114 },
  { key: 'pre', short: 'PRE', full: 'PRESENÇA', cx: 82, cy: 218 },
  { key: 'vig', short: 'VIG', full: 'VIGOR', cx: 198, cy: 218 },
];

export function AttributePentagram({
  attributes,
  readOnly = false,
  onChange,
  onRollAttribute,
}: AttributePentagramProps) {
  const [editing, setEditing] = useState(false);

  const handleUpdate = (key: AttributeKey, raw: string) => {
    const val = Math.max(-5, Math.min(10, Number(raw) || 0));
    onChange({ ...attributes, [key]: val });
  };

  return (
    <div className="relative mx-auto w-[280px] select-none">
      {!readOnly && (
        <button
          type="button"
          onClick={() => setEditing((v) => !v)}
          title={editing ? 'Concluir edição de atributos' : 'Editar atributos'}
          className="absolute right-0 top-0 z-20 rounded-lg border border-zinc-700 bg-zinc-900/90 p-1.5 text-zinc-300 transition hover:border-purple-500 hover:text-white"
        >
          {editing ? (
            <Check className="h-4 w-4 text-emerald-400" />
          ) : (
            <Pencil className="h-3.5 w-3.5" />
          )}
        </button>
      )}

      <svg
        viewBox="0 0 280 266"
        className="h-[266px] w-[280px]"
        aria-label="Pentagrama de Atributos"
      >
        {/* Anel externo estilo Ordem */}
        <circle
          cx="140"
          cy="138"
          r="94"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <circle
          cx="140"
          cy="138"
          r="84"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="1"
        />

        {/* Linhas conectando o pentagrama */}
        <polygon
          points="140,46 232,114 198,218 82,218 48,114"
          fill="none"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.5"
        />
        <polygon
          points="140,46 198,218 48,114 232,114 82,218"
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth="1"
        />

        {/* Circulo central ATRIBUTOS */}
        <circle
          cx="140"
          cy="138"
          r="38"
          fill="#f4f4f5"
          stroke="#111114"
          strokeWidth="3"
        />
        <text
          x="140"
          y="142"
          textAnchor="middle"
          fill="#111114"
          fontSize="10"
          fontWeight="800"
          letterSpacing="1"
        >
          ATRIBUTOS
        </text>
      </svg>

      {/* Nós interativos posicionados exatamente nos vértices */}
      {NODES.map((node) => {
        const val = attributes[node.key];
        return (
          <div
            key={node.key}
            style={{
              left: `${node.cx}px`,
              top: `${node.cy}px`,
            }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            {editing ? (
              <div className="flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full border-2 border-purple-400 bg-[#111114] shadow-lg">
                <input
                  type="number"
                  min={-5}
                  max={10}
                  value={val}
                  onChange={(e) => handleUpdate(node.key, e.target.value)}
                  className="font-mono-code w-10 bg-transparent text-center text-xl font-extrabold text-white outline-none"
                />
                <span className="text-[9px] font-bold tracking-wider text-purple-300">
                  {node.short}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onRollAttribute(node.key, node.full, val)}
                title={`Rolar teste de ${node.full} (${val}d20)`}
                className="group flex h-[68px] w-[68px] flex-col items-center justify-center rounded-full border-2 border-zinc-200 bg-[#111114] shadow-lg transition hover:scale-105 hover:border-purple-400 hover:bg-purple-950/40"
              >
                <span className="font-mono-code text-2xl font-extrabold leading-none text-white group-hover:text-purple-200">
                  {val}
                </span>
                <span className="mt-0.5 text-[7px] font-semibold tracking-wider text-zinc-400">
                  {node.full}
                </span>
                <span className="text-[10px] font-extrabold leading-none tracking-wider text-white">
                  {node.short}
                </span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
