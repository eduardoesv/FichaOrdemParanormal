import { ChevronDown, ChevronUp, Filter, Plus, Search, X } from 'lucide-react';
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

export function abbreviateElement(el?: string): string {
  const n = (el || '').trim().toLowerCase();
  if (n.startsWith('san')) return 'SAN';
  if (n.startsWith('mor')) return 'MOR';
  if (n.startsWith('con')) return 'CON';
  if (n.startsWith('ene')) return 'ENE';
  if (n.startsWith('med')) return 'MED';
  if (n.startsWith('var')) return 'VAR';
  return (el || '').slice(0, 3).toUpperCase();
}

export function splitRitualEnhancement(
  kind: 'Discente' | 'Verdadeiro',
  text: string,
  customCost?: number,
  usePD = false
): { prefix: string; body: string } {
  const res = usePD ? 'PD' : 'PE';
  const trimmed = text.trim();
  const match = trimmed.match(
    /^(Discente|Verdadeiro)\s*(?:\(\s*\+?\s*(\d+)\s*P[ED]\s*\))?\s*:?\s*([\s\S]*)$/i
  );
  if (match) {
    const cost =
      typeof customCost === 'number' && Number.isFinite(customCost)
        ? customCost
        : match[2]
          ? parseInt(match[2], 10)
          : undefined;
    const prefix =
      cost !== undefined ? `${kind} (+${cost} ${res}):` : `${kind}:`;
    return { prefix, body: match[3].trim() };
  }
  const prefix =
    typeof customCost === 'number' && Number.isFinite(customCost)
      ? `${kind} (+${customCost} ${res}):`
      : `${kind}:`;
  return { prefix, body: trimmed };
}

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
  onCreateCustom?: () => void;
  onClose: () => void;
}

export function RitualCatalogModal({
  onAdd,
  onCreateCustom,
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
  ];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return RITUAIS.filter((r) => {
      if (element !== 'Todos') {
        const matchesEl =
          r.element === element || Boolean(r.elements?.includes(element));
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

        <div className="space-y-2.5 border-b border-zinc-800 px-4 py-3 sm:space-y-3 sm:px-5 sm:py-3.5">
          {/* Filtro de Elementos + Novo Ritual */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {elements.map((el) => (
                <button
                  key={el}
                  type="button"
                  onClick={() => setElement(el)}
                  title={el}
                  className={`rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    element === el
                      ? 'bg-purple-600 text-white'
                      : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  {el === 'Todos' ? (
                    'Todos'
                  ) : (
                    <>
                      <span className="sm:hidden">{abbreviateElement(el)}</span>
                      <span className="hidden sm:inline">{el}</span>
                    </>
                  )}
                </button>
              ))}
            </div>
            {onCreateCustom && (
              <button
                type="button"
                onClick={onCreateCustom}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-purple-500 px-3 py-1 text-xs font-bold text-zinc-100 transition hover:bg-purple-600/20"
              >
                <Plus className="h-3.5 w-3.5" />
                Novo Ritual
              </button>
            )}
          </div>

          {/* Filtro de Círculo */}
          <div className="flex flex-wrap gap-1.5">
            {[0, 1, 2, 3, 4].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCircle(c)}
                className={`rounded border px-2 py-0.5 text-[11px] font-semibold transition sm:px-2.5 ${
                  circle === c
                    ? 'border-purple-500 bg-purple-600/20 text-purple-300'
                    : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:text-white'
                }`}
              >
                {c === 0 ? 'Todos' : `${c}º Circ.`}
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
        <div className="flex-1 space-y-2 overflow-y-auto p-3.5 sm:p-5">
          {filtered.map((r) => {
            const open = expandedId === r.id;
            const elemStyle =
              ELEMENT_COLORS[r.element] ?? ELEMENT_COLORS.Varia;
            return (
              <div
                key={r.id}
                className="overflow-hidden rounded-lg border border-zinc-800 bg-[#1a1a1f]"
              >
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : r.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left sm:gap-2.5"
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
                      className={`hidden shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase sm:inline-flex ${elemStyle}`}
                    >
                      {abbreviateElement(r.element)} {r.circle}º
                    </span>
                    <span className="hidden sm:inline-flex">
                      <SourceBadge source={r.source} />
                    </span>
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
                    {/* Tags visíveis no mobile dentro da descrição recolhida */}
                    <div className="mb-2.5 flex flex-wrap items-center gap-1.5 sm:hidden">
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${elemStyle}`}
                      >
                        {abbreviateElement(r.element)} {r.circle}º Circ.
                      </span>
                      <SourceBadge source={r.source} />
                    </div>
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
                    {r.discente &&
                      (() => {
                        const { prefix, body } = splitRitualEnhancement(
                          'Discente',
                          r.discente
                        );
                        return (
                          <p className="mt-2 whitespace-pre-line leading-relaxed text-zinc-200">
                            <strong className="font-bold text-purple-400">
                              {prefix}
                            </strong>{' '}
                            {body}
                          </p>
                        );
                      })()}
                    {r.verdadeiro &&
                      (() => {
                        const { prefix, body } = splitRitualEnhancement(
                          'Verdadeiro',
                          r.verdadeiro
                        );
                        return (
                          <p className="mt-2 whitespace-pre-line leading-relaxed text-zinc-200">
                            <strong className="font-bold text-purple-400">
                              {prefix}
                            </strong>{' '}
                            {body}
                          </p>
                        );
                      })()}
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
  defaultClassName?: string;
  onAdd: (ability: CatalogAbility) => void;
  onCreateCustom?: () => void;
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
  defaultClassName,
  onAdd,
  onCreateCustom,
  onClose,
}: AbilityCatalogModalProps) {
  const initialTab: AbilityMainTab =
    defaultClassName && CLASS_MAIN_TABS.has(defaultClassName as AbilityMainTab)
      ? (defaultClassName as AbilityMainTab)
      : 'Combatente';
  const [mainTab, setMainTab] = useState<AbilityMainTab>(initialTab);
  const [subTab, setSubTab] = useState<string>('__class_powers__');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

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

        <div className="space-y-3 border-b border-zinc-800 px-4 py-3 sm:px-5 sm:py-3.5">
          {/* Desktop: guias e subguias sempre abertas */}
          <div className="hidden space-y-3 md:block">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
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
              {onCreateCustom && (
                <button
                  type="button"
                  onClick={onCreateCustom}
                  className="mb-1 inline-flex shrink-0 items-center gap-1 rounded border border-purple-500 px-3 py-1 text-xs font-bold text-zinc-100 transition hover:bg-purple-600/20"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Nova Habilidade
                </button>
              )}
            </div>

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
          </div>

          {/* Barra de busca + botão de filtro recolhível no Mobile */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar poder ou habilidade..."
                className="w-full rounded-lg border border-zinc-800 bg-[#1b1b20] py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
              />
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((prev) => !prev)}
              title="Filtrar categoria e trilha"
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition md:hidden ${
                mobileFiltersOpen
                  ? 'border-purple-500 bg-purple-600 text-white'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-purple-500'
              }`}
            >
              <Filter className="h-4 w-4" />
            </button>
          </div>

          {/* Resumo do filtro ativo + Nova Habilidade no mobile */}
          <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-400 md:hidden">
            <span className="truncate">
              Filtro:{' '}
              <strong className="text-zinc-200">
                {mainTab}
                {subTabs.length > 0
                  ? ` · ${subTabs.find((s) => s.id === subTab)?.label ?? subTab}`
                  : ''}
              </strong>
            </span>
            {onCreateCustom ? (
              <button
                type="button"
                onClick={onCreateCustom}
                className="inline-flex shrink-0 items-center gap-1 rounded border border-purple-500 px-2.5 py-1 text-[11px] font-bold text-zinc-100 hover:bg-purple-600/20"
              >
                <Plus className="h-3 w-3" />
                Nova
              </button>
            ) : (
              <span className="font-mono-code text-[10px]">
                {filtered.length} itens
              </span>
            )}
          </div>

          {/* Gaveta de filtros recolhível no mobile com barra de rolagem própria */}
          {mobileFiltersOpen && (
            <div className="max-h-[42vh] space-y-3 overflow-y-auto rounded-lg border border-zinc-800 bg-[#18181c] p-3 md:hidden">
              <div>
                <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Categoria
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ABILITY_MAIN_TABS.map((tab) => {
                    const active = mainTab === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => handleSelectMainTab(tab)}
                        className={`rounded border px-2.5 py-1 text-xs font-bold transition ${
                          active
                            ? 'border-purple-500 bg-purple-600 text-white'
                            : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                        }`}
                      >
                        {tab}
                      </button>
                    );
                  })}
                </div>
              </div>

              {subTabs.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    {mainTab === 'Paranormal' ? 'Elemento' : 'Trilha / Poderes'}
                  </div>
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
                            setMobileFiltersOpen(false);
                          }}
                          className={`rounded border px-2.5 py-1 text-[11px] font-bold transition ${
                            active
                              ? 'border-purple-500 bg-purple-600/20 text-purple-300'
                              : 'border-zinc-800 bg-zinc-900 text-zinc-400'
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3.5 sm:p-5">
          {filtered.map((h) => {
            const open = expandedId === h.id;
            return (
              <div
                key={h.id}
                className="overflow-hidden rounded-lg border border-zinc-800 bg-[#1a1a1f]"
              >
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:px-4 sm:py-3">
                  <button
                    type="button"
                    onClick={() => setExpandedId(open ? null : h.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left sm:gap-2.5"
                  >
                    {open ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                    )}
                    <span className="truncate text-sm font-bold text-white">
                      {h.name}
                    </span>
                    <span className="hidden shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-purple-300 sm:inline-flex">
                      {h.category}
                    </span>
                    {h.element && (
                      <span className="hidden shrink-0 rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300 sm:inline-flex">
                        {abbreviateElement(h.element)}
                      </span>
                    )}
                    <span className="hidden sm:inline-flex">
                      <SourceBadge source={h.source} />
                    </span>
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
                    {/* Tags visíveis no mobile dentro da descrição recolhida */}
                    <div className="mb-2 flex flex-wrap items-center gap-1.5 sm:hidden">
                      <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-purple-300">
                        {h.category}
                      </span>
                      {h.element && (
                        <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                          {abbreviateElement(h.element)}
                        </span>
                      )}
                      <SourceBadge source={h.source} />
                    </div>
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
// 3. MODAL ADICIONAR EQUIPAMENTOS & ITENS (COM FILTROS CONTEXTUAIS)
// ============================================================
interface EquipmentCatalogModalProps {
  onAddItem: (item: CatalogEquipment) => void;
  onCreateCustom?: () => void;
  onClose: () => void;
}

const EQUIP_TYPES: Array<CatalogEquipment['type']> = [
  'Arma',
  'Munição',
  'Proteção',
  'Geral',
  'Item Paranormal',
  'Item Amaldiçoado',
];
const EQUIP_CATEGORIES: Array<CatalogEquipment['category']> = ['0', 'I', 'II', 'III', 'IV'];
const SPACE_BUCKETS = ['0', '0.5', '1', '2', '3+', 'Negativo'] as const;
const WEAPON_PROFS = ['Simples', 'Tática', 'Pesada'] as const;
const WEAPON_SUBTYPES = ['Corpo a Corpo', 'Fogo', 'Disparo', 'Arremesso'] as const;
const WEAPON_GRIPS = ['Leve', 'Uma Mão', 'Duas Mãos'] as const;
const WEAPON_RANGES = ['Corpo a Corpo', 'Curto', 'Médio', 'Longo', 'Extremo'] as const;
const WEAPON_DAMAGE_TYPES = ['Corte', 'Impacto', 'Perfuração', 'Balístico', 'Fogo', 'Energia'] as const;
const CURSED_ELEMENTS = ['Conhecimento', 'Energia', 'Morte', 'Sangue', 'Medo', 'Varia'] as const;

function matchesSpaceBucket(spaces: number, bucket: string): boolean {
  if (bucket === 'Negativo') return spaces < 0;
  if (bucket === '0') return spaces === 0;
  if (bucket === '0.5') return spaces > 0 && spaces < 1;
  if (bucket === '1') return spaces === 1;
  if (bucket === '2') return spaces === 2;
  if (bucket === '3+') return spaces >= 3;
  return true;
}

function matchesWeaponSubtype(grip: string | undefined, subtype: string): boolean {
  const g = (grip ?? '').toLowerCase();
  if (subtype === 'Corpo a Corpo') return g.includes('corpo a corpo');
  if (subtype === 'Fogo') return g.includes('fogo');
  if (subtype === 'Disparo') return g.includes('disparo');
  if (subtype === 'Arremesso') return g.includes('arremesso');
  return true;
}

function matchesWeaponGrip(grip: string | undefined, target: string): boolean {
  const g = (grip ?? '').toLowerCase();
  if (target === 'Leve') return g.includes('leve');
  if (target === 'Uma Mão') return g.includes('uma mão') || g.includes('arremesso');
  if (target === 'Duas Mãos') return g.includes('duas mãos');
  return true;
}

function matchesDamageType(dt: string | undefined, target: string): boolean {
  const d = (dt ?? '').toUpperCase();
  if (target === 'Corte') return d === 'C' || d.startsWith('C ') || d.includes('CORTE');
  if (target === 'Impacto') return d === 'I' || d.startsWith('I ') || d.includes('IMPACTO');
  if (target === 'Perfuração') return d === 'P' || d.startsWith('P ') || d.includes('PERFURA');
  if (target === 'Balístico') return d === 'B' || d.startsWith('B ') || d.includes('BALÍST');
  if (target === 'Fogo') return d.includes('FOGO');
  if (target === 'Energia') return d.includes('ENERGIA') || d.includes('ELETRICIDADE');
  return true;
}

export function EquipmentCatalogModal({
  onAddItem,
  onCreateCustom,
  onClose,
}: EquipmentCatalogModalProps) {
  const [itemType, setItemType] = useState<string>('Todos');
  const [category, setCategory] = useState<string>('');
  const [spaceBucket, setSpaceBucket] = useState<string>('');
  const [proficiency, setProficiency] = useState<string>('');
  const [weaponSubtype, setWeaponSubtype] = useState<string>('');
  const [weaponGrip, setWeaponGrip] = useState<string>('');
  const [weaponRange, setWeaponRange] = useState<string>('');
  const [damageType, setDamageType] = useState<string>('');
  const [element, setElement] = useState<string>('');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const handleSelectType = (next: string) => {
    setItemType(next);
    // Limpa subfiltros que não pertencem ao novo tipo
    if (next !== 'Arma') {
      setProficiency('');
      setWeaponSubtype('');
      setWeaponGrip('');
      setWeaponRange('');
      setDamageType('');
    }
    if (next !== 'Item Amaldiçoado') {
      setElement('');
    }
  };

  const clearAllFilters = () => {
    setItemType('Todos');
    setCategory('');
    setSpaceBucket('');
    setProficiency('');
    setWeaponSubtype('');
    setWeaponGrip('');
    setWeaponRange('');
    setDamageType('');
    setElement('');
  };

  const activeFilterCount = [
    itemType !== 'Todos' ? itemType : '',
    category,
    spaceBucket,
    proficiency,
    weaponSubtype,
    weaponGrip,
    weaponRange,
    damageType,
    element,
  ].filter(Boolean).length;

  const filteredEquip = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EQUIPAMENTOS.filter((e) => {
      if (itemType !== 'Todos' && e.type !== itemType) return false;
      if (category && e.category !== category) return false;
      if (spaceBucket && !matchesSpaceBucket(e.spaces, spaceBucket)) return false;

      if (itemType === 'Arma') {
        if (proficiency && e.proficiency !== proficiency) return false;
        if (weaponSubtype && !matchesWeaponSubtype(e.grip, weaponSubtype)) return false;
        if (weaponGrip && !matchesWeaponGrip(e.grip, weaponGrip)) return false;
        if (weaponRange) {
          if (weaponRange === 'Corpo a Corpo') {
            if (e.range) return false;
          } else if (e.range !== weaponRange) {
            return false;
          }
        }
        if (damageType && !matchesDamageType(e.damageType, damageType)) return false;
      }

      if (itemType === 'Item Amaldiçoado' && element && e.element !== element) {
        return false;
      }

      if (
        q &&
        !e.name.toLowerCase().includes(q) &&
        !e.description.toLowerCase().includes(q) &&
        !(e.element ?? '').toLowerCase().includes(q) &&
        !(e.proficiency ?? '').toLowerCase().includes(q) &&
        !(e.grip ?? '').toLowerCase().includes(q) &&
        !e.source.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    itemType,
    category,
    spaceBucket,
    proficiency,
    weaponSubtype,
    weaponGrip,
    weaponRange,
    damageType,
    element,
    search,
  ]);

  const toggleVal = (cur: string, next: string, setter: (v: string) => void) => {
    setter(cur === next ? '' : next);
  };

  const renderFilterChip = (
    label: string,
    active: boolean,
    onClick: () => void
  ) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className={`rounded border px-2 py-1 text-[11px] font-bold transition ${
        active
          ? 'border-purple-500 bg-purple-600/20 text-purple-300'
          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
      }`}
    >
      {label}
    </button>
  );

  const filterPanelContent = (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-300">
          Filtros {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
        </span>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-[11px] font-bold text-rose-400 hover:underline"
          >
            Limpar
          </button>
        )}
      </div>

      {/* Sempre visível: Tipo de Item */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
          Tipo de Item
        </div>
        <div className="flex flex-wrap gap-1.5">
          {renderFilterChip('Todos', itemType === 'Todos', () =>
            handleSelectType('Todos')
          )}
          {EQUIP_TYPES.map((t) =>
            renderFilterChip(t, itemType === t, () => handleSelectType(t))
          )}
        </div>
      </div>

      {/* Sempre visível: Categoria */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
          Categoria
        </div>
        <div className="flex flex-wrap gap-1.5">
          {EQUIP_CATEGORIES.map((c) =>
            renderFilterChip(c, category === c, () =>
              toggleVal(category, c, setCategory)
            )
          )}
        </div>
      </div>

      {/* Sempre visível: Espaços */}
      <div>
        <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
          Espaços
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SPACE_BUCKETS.map((sb) =>
            renderFilterChip(sb, spaceBucket === sb, () =>
              toggleVal(spaceBucket, sb, setSpaceBucket)
            )
          )}
        </div>
      </div>

      {/* Subfiltros contextuais para Arma */}
      {itemType === 'Arma' && (
        <>
          <div className="border-t border-zinc-800 pt-3">
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Proficiência
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEAPON_PROFS.map((p) =>
                renderFilterChip(p, proficiency === p, () =>
                  toggleVal(proficiency, p, setProficiency)
                )
              )}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Tipo de Arma
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEAPON_SUBTYPES.map((st) =>
                renderFilterChip(st, weaponSubtype === st, () =>
                  toggleVal(weaponSubtype, st, setWeaponSubtype)
                )
              )}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Empunhadura
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEAPON_GRIPS.map((g) =>
                renderFilterChip(g, weaponGrip === g, () =>
                  toggleVal(weaponGrip, g, setWeaponGrip)
                )
              )}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Alcance
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEAPON_RANGES.map((r) =>
                renderFilterChip(r, weaponRange === r, () =>
                  toggleVal(weaponRange, r, setWeaponRange)
                )
              )}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
              Tipo de Dano
            </div>
            <div className="flex flex-wrap gap-1.5">
              {WEAPON_DAMAGE_TYPES.map((d) =>
                renderFilterChip(d, damageType === d, () =>
                  toggleVal(damageType, d, setDamageType)
                )
              )}
            </div>
          </div>
        </>
      )}

      {/* Subfiltro contextual para Item Amaldiçoado */}
      {itemType === 'Item Amaldiçoado' && (
        <div className="border-t border-zinc-800 pt-3">
          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            Elemento
          </div>
          <div className="flex flex-wrap gap-1.5">
            {CURSED_ELEMENTS.map((el) =>
              renderFilterChip(el, element === el, () =>
                toggleVal(element, el, setElement)
              )
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
    >
      <div className="flex h-[88vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#141418] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <h2 className="text-base font-bold text-white sm:text-lg">
            Adicionar Equipamentos & Itens ({filteredEquip.length})
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {/* Sidebar de Filtros (PC) + botão Novo Item no rodapé esquerdo */}
          <aside className="hidden w-64 shrink-0 flex-col border-r border-zinc-800 bg-[#16161c] md:flex">
            <div className="flex-1 overflow-y-auto p-4">{filterPanelContent}</div>
            {onCreateCustom && (
              <div className="border-t border-zinc-800 p-3">
                <button
                  type="button"
                  onClick={onCreateCustom}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded border border-purple-500 px-3 py-2 text-xs font-bold text-zinc-100 transition hover:bg-purple-600/20"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Novo Item
                </button>
              </div>
            )}
          </aside>

          {/* Coluna Principal: Busca + Filtro Mobile + Lista de Itens */}
          <div className="flex min-h-0 flex-1 flex-col">
            <div className="border-b border-zinc-800 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar arma, proteção, munição ou item..."
                    className="w-full rounded-lg border border-zinc-800 bg-[#1b1b20] py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition md:hidden ${
                    mobileFiltersOpen || activeFilterCount > 0
                      ? 'border-purple-500 bg-purple-600/20 text-purple-300'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                  }`}
                  title="Filtros"
                >
                  <Filter className="h-4 w-4" />
                  {activeFilterCount > 0 && <span>{activeFilterCount}</span>}
                </button>
                {onCreateCustom && (
                  <button
                    type="button"
                    onClick={onCreateCustom}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-purple-500 px-2.5 py-2 text-xs font-bold text-zinc-100 hover:bg-purple-600/20 md:hidden"
                    title="Criar item personalizado"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Novo
                  </button>
                )}
              </div>

              {/* Gaveta de Filtros Mobile com barra própria de rolagem */}
              {mobileFiltersOpen && (
                <div className="mt-3 max-h-64 overflow-y-auto rounded-lg border border-zinc-800 bg-[#16161c] p-3 md:hidden">
                  {filterPanelContent}
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {filteredEquip.map((eq) => {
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
                          <div className="mt-0.5 flex flex-wrap gap-2.5 text-[11px] text-zinc-400">
                            {eq.defenseBonus !== undefined && (
                              <span>
                                <strong className="text-purple-400">Defesa:</strong> +
                                {eq.defenseBonus}
                              </span>
                            )}
                            <span>
                              <strong className="text-purple-400">Categoria:</strong>{' '}
                              {eq.category}
                            </span>
                            {eq.damage && (
                              <span>
                                <strong className="text-purple-400">Dano:</strong>{' '}
                                {eq.damage}
                              </span>
                            )}
                            {eq.critical && (
                              <span>
                                <strong className="text-purple-400">Crítico:</strong>{' '}
                                {eq.critical}
                              </span>
                            )}
                            {eq.range && (
                              <span>
                                <strong className="text-purple-400">Alcance:</strong>{' '}
                                {eq.range}
                              </span>
                            )}
                            {eq.damageType && (
                              <span>
                                <strong className="text-purple-400">Tipo:</strong>{' '}
                                {eq.damageType}
                              </span>
                            )}
                            <span>
                              <strong className="text-purple-400">Espaços:</strong>{' '}
                              {eq.spaces}
                            </span>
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
                        {(eq.proficiency || eq.grip) && (
                          <p className="mb-1.5 text-[11px] font-semibold italic text-zinc-400">
                            {[
                              eq.proficiency ? `Armas ${eq.proficiency}` : '',
                              eq.grip ?? '',
                            ]
                              .filter(Boolean)
                              .join(' — ')}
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
              {filteredEquip.length === 0 && (
                <p className="py-10 text-center text-xs text-zinc-500">
                  Nenhum equipamento encontrado com os filtros atuais.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// 4. MODAL MELHORIAS PARA ITENS (MODIFICAÇÕES & MALDIÇÕES — ESTILO CRIS)
// ============================================================
interface ItemModificationsModalProps {
  itemType: CatalogEquipment['type'];
  itemGrip?: string;
  itemName?: string;
  onAddMod: (mod: CatalogModOrCurse, kind: 'modificacao' | 'maldicao') => void;
  onClose: () => void;
}

function matchesItemSubtypeForMod(
  m: CatalogModOrCurse,
  itemType: CatalogEquipment['type'],
  itemGrip?: string,
  itemName?: string
): boolean {
  const cat = m.category.toLowerCase();
  const pre = (m.prerequisite || '').toLowerCase();
  const grip = (itemGrip || '').toLowerCase();
  const name = (itemName || '').toLowerCase();

  // Regra oficial (OPp76): Soqueira é item geral/acessório, mas recebe modificações e maldições de armas corpo a corpo
  if (name.includes('soqueira')) {
    if (!cat.includes('arma')) return false;
    if (cat.includes('(fogo)')) return false;
    if (pre.includes('armas de fogo, bestas ou balestras')) return false;
    return true;
  }

  if (itemType === 'Arma') {
    if (!cat.includes('arma')) return false;

    const isFirearm = grip.includes('fogo');
    const isMelee = grip.includes('corpo a corpo');
    const isDisparo = grip.includes('disparo');
    const isArremesso = grip.includes('arremesso');
    const hasGrip = Boolean(grip);

    // Modificações exclusivas de Armas de Fogo
    if (cat.includes('(fogo)')) {
      return hasGrip ? isFirearm : true;
    }

    // Modificações exclusivas de Corpo a Corpo e Disparo
    if (cat.includes('(corpo a corpo e disparo)')) {
      if (hasGrip && isFirearm) return false;
      if (pre.includes('uma mão ou leves')) {
        if (hasGrip && !(isMelee && (grip.includes('uma mão') || grip.includes('leve')))) {
          return false;
        }
      }
      return true;
    }

    // Pré-requisitos específicos (ex: Empuxo, Carregador Rápido)
    if (pre.includes('apenas armas corpo a corpo')) {
      return hasGrip ? isMelee : true;
    }
    if (pre.includes('armas de fogo, bestas ou balestras')) {
      if (!hasGrip && !name) return true;
      return isFirearm || name.includes('besta') || name.includes('balestra');
    }

    // Demais modificações/maldições gerais de Arma (Discreta, Tática, Maldições de Arma)
    if (hasGrip && !isFirearm && !isMelee && !isDisparo && !isArremesso) {
      return true;
    }
    return true;
  }

  if (itemType === 'Proteção') {
    if (!cat.includes('prote')) return false;
    if (pre.includes('apenas proteções pesadas') && name.includes('leve')) {
      return false;
    }
    if (pre.includes('apenas proteções pesadas') && name.includes('escudo')) {
      return false;
    }
    if (pre.includes('apenas proteções leves') && name.includes('pesada')) {
      return false;
    }
    return true;
  }

  if (itemType === 'Munição') {
    return cat.includes('muni');
  }

  // Geral / Item Amaldiçoado
  if (name.includes('granada')) return cat.includes('granada');
  if (name.includes('drone')) return cat.includes('drone');
  if (name.includes('cicatrizante') || name.includes('medicamento')) {
    return cat.includes('medic');
  }
  if (name.includes('câmera de aura') || name.includes('camera de aura')) {
    return cat.includes('item paranormal') || cat.includes('acess');
  }

  return (
    cat.includes('acess') ||
    cat.includes('geral') ||
    cat.includes('item paranormal')
  );
}

export function ItemModificationsModal({
  itemType,
  itemGrip,
  itemName,
  onAddMod,
  onClose,
}: ItemModificationsModalProps) {
  const [modTab, setModTab] = useState<'modificacao' | 'maldicao'>('modificacao');
  const [search, setSearch] = useState('');
  const [showAllCategories, setShowAllCategories] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return MODIFICACOES.filter((m) => {
      const isCurse =
        m.category.toLowerCase().includes('maldi') || Boolean(m.element);
      if (modTab === 'maldicao' && !isCurse) return false;
      if (modTab === 'modificacao' && isCurse) return false;

      if (
        !showAllCategories &&
        !matchesItemSubtypeForMod(m, itemType, itemGrip, itemName)
      ) {
        return false;
      }

      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.description.toLowerCase().includes(q) &&
        !m.category.toLowerCase().includes(q) &&
        !m.element.toLowerCase().includes(q) &&
        !m.source.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [modTab, search, showAllCategories, itemType, itemGrip, itemName]);

  return (
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#141418] shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div>
            <h3 className="text-base font-bold text-white">Melhorias para itens</h3>
            {itemName && (
              <p className="text-[11px] text-zinc-400">
                Compatíveis com <strong className="text-zinc-200">{itemName}</strong>
                {itemGrip ? ` (${itemGrip})` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-3 border-b border-zinc-800 px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex overflow-hidden rounded border border-purple-500/60">
              <button
                type="button"
                onClick={() => {
                  setModTab('modificacao');
                  setExpandedId(null);
                }}
                className={`px-4 py-1.5 text-xs font-bold transition ${
                  modTab === 'modificacao'
                    ? 'bg-purple-600 text-white'
                    : 'bg-zinc-900 text-zinc-300 hover:text-white'
                }`}
              >
                Modificações
              </button>
              <button
                type="button"
                onClick={() => {
                  setModTab('maldicao');
                  setExpandedId(null);
                }}
                className={`px-4 py-1.5 text-xs font-bold transition ${
                  modTab === 'maldicao'
                    ? 'bg-purple-600 text-white'
                    : 'bg-zinc-900 text-zinc-300 hover:text-white'
                }`}
              >
                Maldições
              </button>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-400">
              <input
                type="checkbox"
                checked={showAllCategories}
                onChange={(e) => setShowAllCategories(e.target.checked)}
                className="h-3.5 w-3.5 accent-purple-500"
              />
              Mostrar todas as categorias
            </label>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar modificação ou maldição..."
              className="w-full rounded-lg border border-zinc-800 bg-[#1b1b20] py-2 pl-9 pr-3 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
            />
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-4">
          {filtered.map((m) => {
            const isOpen = expandedId === m.id;
            return (
              <div
                key={m.id}
                className="rounded-lg border border-zinc-800 border-l-2 border-l-purple-500 bg-[#1a1a1f]"
              >
                <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : m.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <strong className="text-sm text-white">{m.name}</strong>
                        <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                          {m.category}
                        </span>
                        {m.element && (
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              ELEMENT_COLORS[m.element] ?? ELEMENT_COLORS.Varia
                            }`}
                          >
                            {m.element}
                          </span>
                        )}
                        <SourceBadge source={m.source} />
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddMod(m, modTab)}
                    className="shrink-0 rounded bg-purple-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    Adicionar
                  </button>
                </div>

                {isOpen && (
                  <div className="border-t border-zinc-800/80 px-3.5 py-2.5">
                    {m.prerequisite && (
                      <p className="mb-1.5 text-[11px] font-semibold text-amber-300">
                        Pré-requisito: {m.prerequisite}
                      </p>
                    )}
                    <p className="whitespace-pre-line text-xs leading-relaxed text-zinc-300">
                      {m.description}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="py-8 text-center text-xs text-zinc-500">
              Nenhuma melhoria encontrada para este tipo de item. Marque
              &ldquo;Mostrar todas as categorias&rdquo; para ver a lista completa.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
