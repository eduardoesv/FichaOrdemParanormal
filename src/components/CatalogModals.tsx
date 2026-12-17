import { ChevronDown, ChevronUp, Plus, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  CLASSES,
  EQUIPAMENTOS,
  HABILIDADES,
  MODIFICACOES,
  RITUAIS,
  type CatalogAbility,
  type CatalogEquipment,
  type CatalogModOrCurse,
  type CatalogRitual,
} from '../data/catalog';

const ELEMENT_COLORS: Record<string, string> = {
  Conhecimento: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Energia: 'bg-purple-500/25 text-purple-300 border-purple-500/40',
  Morte: 'bg-zinc-700/60 text-zinc-200 border-zinc-500/50',
  Sangue: 'bg-red-600/25 text-red-300 border-red-500/40',
  Medo: 'bg-sky-500/20 text-sky-200 border-sky-400/40',
  Varia: 'bg-indigo-500/25 text-indigo-300 border-indigo-400/40',
};

export function SourceBadge({ source }: { source?: string }) {
  if (!source) return null;
  let style = 'border-zinc-700/80 bg-zinc-800/80 text-zinc-300';
  if (source.startsWith('SaH')) {
    style = 'border-rose-500/35 bg-rose-500/15 text-rose-300';
  } else if (source.startsWith('AS')) {
    style = 'border-amber-500/35 bg-amber-500/15 text-amber-300';
  }
  return (
    <span
      title={`Origem no PDF: ${source}`}
      className={`font-mono-code shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-semibold tracking-tight ${style}`}
    >
      {source}
    </span>
  );
}

// ============================================================
// 1. MODAL ADICIONAR RITUAIS (fiel ao print do CRIS!)
// ============================================================
interface RitualCatalogModalProps {
  onAdd: (ritual: CatalogRitual) => void;
  onClose: () => void;
}

export function RitualCatalogModal({
  onAdd,
  onClose,
}: RitualCatalogModalProps) {
  const [element, setElement] = useState<string>('Todos');
  const [circle, setCircle] = useState<number>(0);
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(
    RITUAIS[0]?.id ?? null
  );

  const elements = [
    'Todos',
    'Conhecimento',
    'Energia',
    'Morte',
    'Sangue',
    'Medo',
    'Varia',
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return RITUAIS.filter((r) => {
      if (element !== 'Todos') {
        const matchesEl =
          r.element === element ||
          (element !== 'Varia' && r.elements?.includes(element));
        if (!matchesEl) return false;
      }
      if (circle !== 0 && r.circle !== circle) return false;
      if (
        q &&
        !r.name.toLowerCase().includes(q) &&
        !r.description.toLowerCase().includes(q) &&
        !r.source.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [element, circle, search]);

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#141418] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-lg font-bold text-white">Adicionar Rituais</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 border-b border-zinc-800 px-5 py-3.5">
          {/* Filtro de Elementos */}
          <div className="flex flex-wrap gap-1.5">
            {elements.map((el) => (
              <button
                key={el}
                type="button"
                onClick={() => setElement(el)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  element === el
                    ? 'bg-purple-600 text-white'
                    : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                }`}
              >
                {el}
              </button>
            ))}
          </div>

          {/* Filtro de Círculo */}
          <div className="flex flex-wrap gap-1.5">
            {[0, 1, 2, 3, 4].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCircle(c)}
                className={`rounded border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                  circle === c
                    ? 'border-purple-500 bg-purple-600/20 text-purple-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >
                {c === 0 ? 'Todos' : `${c}º Círculo`}
              </button>
            ))}
          </div>

          {/* Busca */}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar ritual..."
              className="w-full rounded-lg border border-zinc-800 bg-[#1b1b20] py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
            />
          </div>
        </div>

        {/* Lista */}
        <div className="flex-1 space-y-2 overflow-y-auto p-5">
          {filtered.map((r) => {
            const open = expandedId === r.id;
            const elemStyle =
              ELEMENT_COLORS[r.element] ?? ELEMENT_COLORS.Varia;
            return (
              <div
                key={r.id}
                className="overflow-hidden rounded-lg border border-zinc-800 bg-[#1a1a1f]"
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : r.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    {open ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                    )}
                    <span className="truncate text-sm font-bold text-white">
                      {r.name}
                    </span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${elemStyle}`}
                    >
                      {r.element} {r.circle}
                    </span>
                    <SourceBadge source={r.source} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onAdd(r)}
                    title="Adicionar à ficha"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-purple-600 text-white transition hover:bg-purple-500"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {open && (
                  <div className="border-t border-purple-500/40 px-4 py-3.5 text-xs text-zinc-300">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <div>
                          <span className="font-semibold text-purple-400">
                            Execução:{' '}
                          </span>
                          {r.execution}
                        </div>
                        <div>
                          <span className="font-semibold text-purple-400">
                            Alcance:{' '}
                          </span>
                          {r.range}
                        </div>
                        <div>
                          <span className="font-semibold text-purple-400">
                            Alvo:{' '}
                          </span>
                          {r.target}
                        </div>
                        <div>
                          <span className="font-semibold text-purple-400">
                            Duração:{' '}
                          </span>
                          {r.duration}
                        </div>
                        {r.resistance && (
                          <div>
                            <span className="font-semibold text-purple-400">
                              Resistência:{' '}
                            </span>
                            {r.resistance}
                          </div>
                        )}
                      </div>

                      {r.symbolUrl && (
                        <img
                          src={r.symbolUrl}
                          alt={`Símbolo de ${r.name}`}
                          className="h-24 w-24 shrink-0 self-center rounded-lg object-contain invert sm:self-start"
                        />
                      )}
                    </div>

                    <p className="mt-3 whitespace-pre-line leading-relaxed text-zinc-200">
                      {r.description}
                    </p>
                    {r.discente && (
                      <p className="mt-2 whitespace-pre-line leading-relaxed text-purple-200/90">
                        {r.discente}
                      </p>
                    )}
                    {r.verdadeiro && (
                      <p className="mt-2 whitespace-pre-line leading-relaxed text-purple-300">
                        {r.verdadeiro}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="py-8 text-center text-xs text-zinc-500">
              Nenhum ritual encontrado.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 2. MODAL ADICIONAR HABILIDADES & PODERES
// ============================================================
interface AbilityCatalogModalProps {
  onAdd: (ability: CatalogAbility) => void;
  onClose: () => void;
}

type AbilityMainTab =
  | 'Origem'
  | 'Combatente'
  | 'Especialista'
  | 'Ocultista'
  | 'Sobrevivente'
  | 'Geral'
  | 'Paranormal';

const ABILITY_MAIN_TABS: AbilityMainTab[] = [
  'Origem',
  'Combatente',
  'Especialista',
  'Ocultista',
  'Sobrevivente',
  'Geral',
  'Paranormal',
];

const CLASS_MAIN_TABS = new Set<AbilityMainTab>([
  'Combatente',
  'Especialista',
  'Ocultista',
  'Sobrevivente',
]);

const PARANORMAL_ELEMENTS = [
  'Todos',
  'Conhecimento',
  'Energia',
  'Morte',
  'Sangue',
  'Variável',
  'Transmissão',
  'Intenção',
];

export function AbilityCatalogModal({
  onAdd,
  onClose,
}: AbilityCatalogModalProps) {
  const [mainTab, setMainTab] = useState<AbilityMainTab>('Combatente');
  const [subTab, setSubTab] = useState<string>('__class_powers__');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const subTabs = useMemo(() => {
    if (CLASS_MAIN_TABS.has(mainTab)) {
      const cls = CLASSES.find((c) => c.name === mainTab);
      const trails = cls?.trails ?? [];
      return [
        { id: '__class_powers__', label: `Poderes de ${mainTab}` },
        ...trails.map((t) => ({ id: t.name, label: t.name })),
      ];
    }
    if (mainTab === 'Paranormal') {
      return PARANORMAL_ELEMENTS.map((el) => ({ id: el, label: el }));
    }
    return [];
  }, [mainTab]);

  const handleSelectMainTab = (tab: AbilityMainTab) => {
    setMainTab(tab);
    setExpandedId(null);
    if (CLASS_MAIN_TABS.has(tab)) {
      setSubTab('__class_powers__');
    } else if (tab === 'Paranormal') {
      setSubTab('Todos');
    } else {
      setSubTab('');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return HABILIDADES.filter((h) => {
      if (CLASS_MAIN_TABS.has(mainTab)) {
        if (subTab === '__class_powers__') {
          if (h.category !== mainTab) return false;
        } else {
          if (h.category !== `Trilha (${mainTab})`) return false;
          const prefix = `${subTab.toLowerCase()} (`;
          if (!h.name.toLowerCase().startsWith(prefix)) return false;
        }
      } else if (mainTab === 'Paranormal') {
        if (h.category !== 'Paranormal') return false;
        if (subTab && subTab !== 'Todos' && h.element !== subTab) return false;
      } else {
        if (h.category !== mainTab) return false;
      }

      if (
        q &&
        !h.name.toLowerCase().includes(q) &&
        !h.description.toLowerCase().includes(q) &&
        !h.element.toLowerCase().includes(q) &&
        !h.prerequisite.toLowerCase().includes(q) &&
        !h.source.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [mainTab, subTab, search]);

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#141418] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-lg font-bold text-white">
            Adicionar Habilidades & Poderes ({HABILIDADES.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 border-b border-zinc-800 px-5 py-3.5">
          {/* Guias principais (estilo CRIS) */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-zinc-800">
            {ABILITY_MAIN_TABS.map((tab) => {
              const active = mainTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleSelectMainTab(tab)}
                  className={`border-b-2 pb-2 text-xs font-bold transition ${
                    active
                      ? 'border-purple-500 text-white'
                      : 'border-transparent text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {tab}
                </button>
              );
            })}
          </div>

          {/* Subguias (Trilhas da classe ou Elementos paranormais) */}
          {subTabs.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {subTabs.map((st) => {
                const active = subTab === st.id;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => {
                      setSubTab(st.id);
                      setExpandedId(null);
                    }}
                    className={`rounded border px-2.5 py-1 text-[11px] font-bold transition ${
                      active
                        ? 'border-purple-500 bg-purple-600/20 text-purple-300'
                        : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar poder ou habilidade..."
              className="w-full rounded-lg border border-zinc-800 bg-[#1b1b20] py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
            />
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-5">
          {filtered.map((h) => {
            const open = expandedId === h.id;
            return (
              <div
                key={h.id}
                className="overflow-hidden rounded-lg border border-zinc-800 bg-[#1a1a1f]"
              >
                <div className="flex items-center justify-between gap-2 px-4 py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : h.id)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    {open ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                    )}
                    <span className="truncate text-sm font-bold text-white">
                      {h.name}
                    </span>
                    <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-purple-300">
                      {h.category}
                    </span>
                    {h.element && (
                      <span className="shrink-0 rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                        {h.element}
                      </span>
                    )}
                    <SourceBadge source={h.source} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onAdd(h)}
                    title="Adicionar à ficha"
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-purple-600 text-white transition hover:bg-purple-500"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>

                {open && (
                  <div className="border-t border-purple-500/30 px-4 py-3 text-xs leading-relaxed text-zinc-300">
                    {h.prerequisite && (
                      <p className="mb-1.5 font-semibold text-amber-300">
                        Pré-requisito: {h.prerequisite}
                      </p>
                    )}
                    <p className="whitespace-pre-line">{h.description}</p>
                    <p className="mt-2 text-[10px] text-zinc-500">
                      Fonte: {h.source}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 3. MODAL ADICIONAR EQUIPAMENTOS / ARMAS / MODIFICAÇÕES / MALDIÇÕES
// ============================================================
interface EquipmentCatalogModalProps {
  onAddItem: (item: CatalogEquipment) => void;
  onAddModAsAbilityOrNote?: (mod: CatalogModOrCurse) => void;
  onClose: () => void;
}

export function EquipmentCatalogModal({
  onAddItem,
  onClose,
}: EquipmentCatalogModalProps) {
  const [tab, setTab] = useState<string>('Todos');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const tabs = [
    'Todos',
    'Arma',
    'Munição',
    'Proteção',
    'Geral',
    'Item Amaldiçoado',
    'Modificações & Maldições',
  ];

  const filteredEquip = useMemo(() => {
    if (tab === 'Modificações & Maldições') return [];
    const q = search.trim().toLowerCase();
    return EQUIPAMENTOS.filter((e) => {
      if (tab !== 'Todos' && e.type !== tab) return false;
      if (
        q &&
        !e.name.toLowerCase().includes(q) &&
        !e.description.toLowerCase().includes(q) &&
        !(e.element ?? '').toLowerCase().includes(q) &&
        !(e.proficiency ?? '').toLowerCase().includes(q) &&
        !e.source.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [tab, search]);

  const filteredMods = useMemo(() => {
    if (tab !== 'Modificações & Maldições') return [];
    const q = search.trim().toLowerCase();
    return MODIFICACOES.filter(
      (m) =>
        !q ||
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.element.toLowerCase().includes(q) ||
        m.prerequisite.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.source.toLowerCase().includes(q)
    );
  }, [tab, search]);

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#141418] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
          <h2 className="text-lg font-bold text-white">
            Adicionar Equipamentos & Itens
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 border-b border-zinc-800 px-5 py-3.5">
          <div className="flex flex-wrap gap-1.5">
            {tabs.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  tab === t
                    ? 'bg-purple-600 text-white'
                    : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar arma, proteção, item, modificação ou maldição..."
              className="w-full rounded-lg border border-zinc-800 bg-[#1b1b20] py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
            />
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-5">
          {tab === 'Modificações & Maldições'
            ? filteredMods.map((m) => {
                const open = expandedId === m.id;
                return (
                  <div
                    key={m.id}
                    className="overflow-hidden rounded-lg border border-zinc-800 bg-[#1a1a1f]"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedId(open ? null : m.id)}
                      className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {open ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                        )}
                        <span className="truncate text-sm font-bold text-white">
                          {m.name}
                        </span>
                        <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-purple-300">
                          {m.category}
                        </span>
                        {m.element && (
                          <span
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              ELEMENT_COLORS[m.element] ?? ELEMENT_COLORS.Varia
                            }`}
                          >
                            {m.element}
                          </span>
                        )}
                        <SourceBadge source={m.source} />
                      </div>
                    </button>
                    {open && (
                      <div className="border-t border-purple-500/30 px-4 py-3 text-xs leading-relaxed text-zinc-300">
                        {m.prerequisite && (
                          <p className="mb-1.5 font-semibold text-amber-300">
                            Aplicação / Pré-requisito: {m.prerequisite}
                          </p>
                        )}
                        <p className="whitespace-pre-line">{m.description}</p>
                      </div>
                    )}
                  </div>
                );
              })
            : filteredEquip.map((eq) => {
                const open = expandedId === eq.id;
                return (
                  <div
                    key={eq.id}
                    className="overflow-hidden rounded-lg border border-zinc-800 bg-[#1a1a1f]"
                  >
                    <div className="flex items-center justify-between gap-2 px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setExpandedId(open ? null : eq.id)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        {open ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="truncate text-sm font-bold text-white">
                              {eq.name}
                            </span>
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                              {eq.type}
                            </span>
                            {eq.element && (
                              <span
                                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                  ELEMENT_COLORS[eq.element] ?? ELEMENT_COLORS.Varia
                                }`}
                              >
                                {eq.element}
                              </span>
                            )}
                            <SourceBadge source={eq.source} />
                          </div>
                          <div className="mt-0.5 flex flex-wrap gap-2 text-[11px] text-zinc-400">
                            <span>
                              <strong className="text-purple-400">Cat:</strong>{' '}
                              {eq.category}
                            </span>
                            <span>
                              <strong className="text-purple-400">Espaços:</strong>{' '}
                              {eq.spaces}
                            </span>
                            {eq.proficiency && (
                              <span>
                                <strong className="text-purple-400">Prof:</strong>{' '}
                                {eq.proficiency}
                              </span>
                            )}
                            {eq.damage && (
                              <span>
                                <strong className="text-purple-400">Dano:</strong>{' '}
                                {eq.damage}
                                {eq.damageType ? ` (${eq.damageType})` : ''}
                              </span>
                            )}
                            {eq.critical && (
                              <span>
                                <strong className="text-purple-400">Crít:</strong>{' '}
                                {eq.critical}
                              </span>
                            )}
                            {eq.range && (
                              <span>
                                <strong className="text-purple-400">Alc:</strong>{' '}
                                {eq.range}
                              </span>
                            )}
                            {eq.defenseBonus !== undefined && (
                              <span>
                                <strong className="text-purple-400">Def:</strong> +
                                {eq.defenseBonus}
                              </span>
                            )}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onAddItem(eq)}
                        title="Adicionar ao inventário"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-purple-600 text-white transition hover:bg-purple-500"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    {open && (
                      <div className="border-t border-purple-500/30 px-4 py-3 text-xs leading-relaxed text-zinc-300">
                        {eq.grip && (
                          <p className="mb-1.5 text-[11px] font-semibold text-zinc-400">
                            Empunhadura: {eq.grip}
                          </p>
                        )}
                        <p className="whitespace-pre-line">
                          {eq.description || 'Equipamento padrão do catálogo.'}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
}
