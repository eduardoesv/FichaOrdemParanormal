import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronUp,
  Cpu,
  Dices,
  ImagePlus,
  Settings,
  Share2,
  Shield,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CLASSES,
  EQUIPAMENTOS,
  ORIGENS,
  RANK_PRESETS,
  type CatalogAbility,
  type CatalogEquipment,
  type CatalogRitual,
} from '../data/catalog';
import type {
  AgentAbility,
  AgentAttack,
  AgentInventoryItem,
  AgentRank,
  AgentRitual,
  AgentSheet,
  AttributeKey,
  CreditLimit,
  RollToastEntry,
  TrainingDegree,
} from '../types';
import { rollDiceFormula, rollOrdemTest } from '../utils/dice';
import { compressImageToDataUrl } from '../utils/image';
import {
  applyAutomaticProgression,
  applySpecialTraining,
  computeRitualCapacity,
  formatAbilityDescription,
  formatAbilityName,
  getAbilityPassiveBonus,
  getRuleFlags,
  levelToNex,
  nexToLevel,
  recalculateVitalsWithPassives,
  sumActivePassiveBonuses,
} from '../utils/progression';
import { AttributePentagram } from './AttributePentagram';
import { CompactSelect } from './CompactSelect';
import {
  AbilityCatalogModal,
  EquipmentCatalogModal,
  RitualCatalogModal,
  SourceBadge,
} from './CatalogModals';

type RightTab = 'combate' | 'habilidades' | 'rituais' | 'inventario' | 'descricao';

interface SheetPageProps {
  sheet: AgentSheet;
  readOnly: boolean;
  onSave: (next: AgentSheet) => Promise<void>;
  onBack: () => void;
}

const ATTR_LABELS: Record<AttributeKey, string> = {
  agi: 'AGI',
  for: 'FOR',
  int: 'INT',
  pre: 'PRE',
  vig: 'VIG',
};

const TRAINING_COLOR: Record<TrainingDegree, string> = {
  0: 'skill-train-0',
  5: 'skill-train-5',
  10: 'skill-train-10',
  15: 'skill-train-15',
};

const NEX_OPTIONS = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99,
].map((v) => ({ value: String(v), label: `${v}%` }));

const LEVEL_OPTIONS = Array.from({ length: 20 }, (_, i) => ({
  value: String(i + 1),
  label: String(i + 1),
}));

const STAGE_OPTIONS = [1, 2, 3, 4, 5].map((st) => ({
  value: String(st),
  label: String(st),
}));

function SkillOtherInput({
  value,
  readOnly,
  colorClass,
  onCommit,
}: {
  value: number;
  readOnly: boolean;
  colorClass: string;
  onCommit: (next: number) => void;
}) {
  const [text, setText] = useState(String(value));

  useEffect(() => {
    setText(String(value));
  }, [value]);

  return (
    <input
      type="text"
      inputMode="numeric"
      readOnly={readOnly}
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        if (!/^-?\d*$/.test(raw)) return;
        setText(raw);
        if (raw !== '' && raw !== '-') {
          onCommit(Number(raw));
        }
      }}
      onBlur={() => {
        if (text === '' || text === '-') {
          setText('0');
          onCommit(0);
        } else {
          const parsed = Number(text);
          const clean = Number.isFinite(parsed) ? parsed : 0;
          setText(String(clean));
          onCommit(clean);
        }
      }}
      className={`font-mono-code w-full border-b border-zinc-700 bg-transparent text-center text-xs outline-none focus:border-purple-500 ${colorClass}`}
    />
  );
}

export function SheetPage({
  sheet,
  readOnly,
  onSave,
  onBack,
}: SheetPageProps) {
  const [localSheet, setLocalSheet] = useState<AgentSheet>(sheet);
  const [activeTab, setActiveTab] = useState<RightTab>('combate');
  const [rollToast, setRollToast] = useState<RollToastEntry | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [editingAbility, setEditingAbility] = useState<AgentAbility | null>(null);

  // Filters
  const [attackFilter, setAttackFilter] = useState('');
  const [freeRollInput, setFreeRollInput] = useState('');
  const [abilityFilter, setAbilityFilter] = useState('');
  const [ritualFilter, setRitualFilter] = useState('');
  const [itemFilter, setItemFilter] = useState('');

  // Expanded accordions
  const [expandedAttackId, setExpandedAttackId] = useState<string | null>(null);
  const [expandedAbilityId, setExpandedAbilityId] = useState<string | null>(null);
  const [expandedRitualId, setExpandedRitualId] = useState<string | null>(null);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  // Modals
  const [showRitualCatalog, setShowRitualCatalog] = useState(false);
  const [showAbilityCatalog, setShowAbilityCatalog] = useState(false);
  const [showEquipCatalog, setShowEquipCatalog] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showSpecialTrainingModal, setShowSpecialTrainingModal] = useState(false);

  const saveTimerRef = useRef<number | null>(null);

  // Sincroniza atualizacoes externas (ex: outra aba / Firebase)
  useEffect(() => {
    setLocalSheet(sheet);
  }, [sheet]);

  useEffect(() => {
    document.title = `${localSheet.name || 'Agente'} — Ficha Ordem Paranormal`;
    return () => {
      document.title = 'Ordem Paranormal — Ficha de Agente';
    };
  }, [localSheet.name]);

  const updateSheet = (updater: (prev: AgentSheet) => AgentSheet) => {
    if (readOnly) return;
    setLocalSheet((prev) => {
      const next = updater(prev);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
      saveTimerRef.current = window.setTimeout(() => {
        onSave(next).catch(() => {});
      }, 350);
      return next;
    });
  };

  const showRoll = (entry: RollToastEntry | null) => {
    if (!entry) return;
    setRollToast(entry);
  };

  // Valores derivados + automação passiva + itens equipados
  const ruleFlags = getRuleFlags(localSheet);
  const passives = useMemo(
    () => sumActivePassiveBonuses(localSheet),
    [localSheet]
  );

  const getItemDefenseBonus = (it: AgentInventoryItem): number => {
    if (typeof it.defenseBonus === 'number' && it.defenseBonus > 0) {
      return it.defenseBonus;
    }
    const lower = it.name.trim().toLowerCase();
    const match = EQUIPAMENTOS.find((e) => e.name.toLowerCase() === lower);
    if (match?.defenseBonus) return match.defenseBonus;
    if (lower.includes('proteção pesada') || lower.includes('protecao pesada')) return 10;
    if (lower.includes('proteção leve') || lower.includes('protecao leve')) return 5;
    if (lower.includes('escudo')) return 2;
    return 0;
  };

  const equippedDefenseBonus = useMemo(
    () =>
      localSheet.inventory.reduce(
        (sum, it) => sum + (it.equipped ? getItemDefenseBonus(it) : 0),
        0
      ),
    [localSheet.inventory]
  );

  const totalEquipDefense = equippedDefenseBonus + localSheet.defenseEquip;
  const totalOtherDefense = localSheet.defenseOther + passives.defense;

  const defenseTotal =
    10 +
    localSheet.attributes.agi +
    totalEquipDefense +
    totalOtherDefense;

  const fortitudeSkill = localSheet.skills.find((s) => s.id === 'fortitude');
  const reflexosSkill = localSheet.skills.find((s) => s.id === 'reflexos');
  const blockTotal = fortitudeSkill
    ? fortitudeSkill.training + fortitudeSkill.other
    : 0;
  const dodgeTotal =
    defenseTotal +
    (reflexosSkill ? reflexosSkill.training + reflexosSkill.other : 0);

  // DT de Rituais usa o limite base de PE/turno (sem bônus como Dedicação/Encarar a Morte)
  // + PRE + mod manual + bônus passivos de DT (ex: Graduado NEX 65% - Rituais Eficientes +5)
  const basePeForDT = Math.max(1, localSheet.pePerTurn - passives.pePerTurn);
  const ritualDT =
    10 +
    basePeForDT +
    localSheet.attributes.pre +
    localSheet.ritualDTMod +
    passives.ritualDT;

  const ritualCapacity = useMemo(
    () => computeRitualCapacity(localSheet),
    [localSheet]
  );

  const currentLoad = useMemo(
    () => localSheet.inventory.reduce((sum, item) => sum + item.spaces, 0),
    [localSheet.inventory]
  );
  const maxLoad =
    Math.max(2, localSheet.attributes.for * 5) +
    localSheet.loadMod +
    passives.load;

  const categoryCounts = useMemo<[number, number, number, number]>(() => {
    const counts: [number, number, number, number] = [0, 0, 0, 0];
    for (const it of localSheet.inventory) {
      if (it.category === 'I') counts[0] += 1;
      else if (it.category === 'II') counts[1] += 1;
      else if (it.category === 'III') counts[2] += 1;
      else if (it.category === 'IV') counts[3] += 1;
    }
    return counts;
  }, [localSheet.inventory]);

  const selectedClassObj =
    CLASSES.find((c) => c.name === localSheet.className) ?? CLASSES[0];

  const handleCopyShareLink = async () => {
    try {
      const url = `${window.location.origin}/?agente=${encodeURIComponent(localSheet.id)}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const adjustBar = (
    barKey: 'hp' | 'pe' | 'san' | 'pd',
    delta: number
  ) => {
    updateSheet((prev) => ({
      ...prev,
      [barKey]: {
        ...prev[barKey],
        current: Math.max(0, prev[barKey].current + delta),
      },
    }));
  };

  const handleFreeRoll = (e: FormEvent) => {
    e.preventDefault();
    const res = rollDiceFormula('Rolagem livre', freeRollInput);
    if (res) {
      showRoll(res);
    }
  };

  // Handlers de adicao a partir dos catalogos
  const handleAddCatalogRitual = (r: CatalogRitual) => {
    const newRitual: AgentRitual = {
      id: crypto.randomUUID(),
      name: r.name,
      element: r.element,
      circle: r.circle,
      execution: r.execution,
      range: r.range,
      target: r.target,
      duration: r.duration,
      resistance: r.resistance,
      description: r.description,
      discente: r.discente,
      verdadeiro: r.verdadeiro,
      normalRoll: r.normalRoll ?? '',
      discenteRoll: r.discenteRoll ?? '',
      verdadeiroRoll: r.verdadeiroRoll ?? '',
      symbolUrl: r.symbolUrl,
      source: r.source,
    };
    updateSheet((prev) => ({
      ...prev,
      rituals: [...prev.rituals, newRitual],
    }));
    setShowRitualCatalog(false);
  };

  const handleAddCatalogAbility = (h: CatalogAbility) => {
    const newAb: AgentAbility = {
      id: crypto.randomUUID(),
      name: h.name,
      category: h.category,
      cost: '',
      description: h.description,
      source: h.source,
      active: true,
    };
    updateSheet((prev) =>
      recalculateVitalsWithPassives({
        ...prev,
        abilities: [...prev.abilities, newAb],
      })
    );
    setShowAbilityCatalog(false);
  };

  const handleAddCatalogEquip = (eq: CatalogEquipment) => {
    const newItem: AgentInventoryItem = {
      id: crypto.randomUUID(),
      name: eq.name,
      type: eq.type,
      category: eq.category,
      spaces: eq.spaces,
      equipped: eq.type === 'Arma' || eq.type === 'Proteção',
      damage: eq.damage,
      critical: eq.critical,
      range: eq.range,
      damageType: eq.damageType,
      defenseBonus: eq.defenseBonus,
      description: eq.description,
      source: eq.source,
    };

    updateSheet((prev) => {
      const isWeaponLike =
        (eq.type === 'Arma' || eq.type === 'Item Amaldiçoado') &&
        Boolean(eq.damage) &&
        eq.damage !== 'Conforme granada';
      const isMelee = Boolean(eq.grip?.includes('Corpo a Corpo'));
      const nextAttacks = isWeaponLike
        ? [
            ...prev.attacks,
            {
              id: crypto.randomUUID(),
              name: eq.name,
              skillId: isMelee ? 'luta' : eq.range ? 'pontaria' : 'luta',
              attackBonus: 0,
              damage: eq.damage!,
              critical: eq.critical || '20/x2',
              range: eq.range || 'Corpo a corpo',
              damageType: eq.damageType || '',
              notes: eq.description,
            },
          ]
        : prev.attacks;

      return {
        ...prev,
        inventory: [...prev.inventory, newItem],
        attacks: nextAttacks,
      };
    });
    setShowEquipCatalog(false);
  };

  const handleAddBlankItem = (type: AgentInventoryItem['type']) => {
    const item: AgentInventoryItem = {
      id: crypto.randomUUID(),
      name: `Novo ${type}`,
      type,
      category: '0',
      spaces: 1,
      equipped: false,
      description: '',
    };
    updateSheet((prev) => ({
      ...prev,
      inventory: [...prev.inventory, item],
    }));
    setExpandedItemId(item.id);
  };

  const handleAddBlankAttack = () => {
    const atk: AgentAttack = {
      id: crypto.randomUUID(),
      name: 'Novo Ataque',
      skillId: 'luta',
      attackBonus: 0,
      damage: '1d8',
      critical: '20/x2',
      range: 'Corpo a corpo',
      damageType: 'C',
      notes: '',
    };
    updateSheet((prev) => ({ ...prev, attacks: [...prev.attacks, atk] }));
    setExpandedAttackId(atk.id);
  };

  const handleAddBlankAbility = () => {
    const ab: AgentAbility = {
      id: crypto.randomUUID(),
      name: 'Nova Habilidade',
      category: 'Personalizada',
      cost: '',
      description: '',
    };
    updateSheet((prev) => ({ ...prev, abilities: [...prev.abilities, ab] }));
    setExpandedAbilityId(ab.id);
  };

  const handleAddBlankRitual = () => {
    const rit: AgentRitual = {
      id: crypto.randomUUID(),
      name: 'Novo Ritual',
      element: 'Conhecimento',
      circle: 1,
      execution: 'padrão',
      range: 'curto',
      target: '1 ser',
      duration: 'instantânea',
      resistance: '',
      description: '',
      discente: '',
      verdadeiro: '',
      normalRoll: '',
      discenteRoll: '',
      verdadeiroRoll: '',
    };
    updateSheet((prev) => ({ ...prev, rituals: [...prev.rituals, rit] }));
    setExpandedRitualId(rit.id);
  };

  const renderResourceBar = (
    label: string,
    barKey: 'hp' | 'pe' | 'san' | 'pd',
    bgClass: string,
    fillClass: string
  ) => {
    const bar = localSheet[barKey];
    const pct = bar.max > 0 ? Math.min(100, (bar.current / bar.max) * 100) : 0;

    return (
      <div>
        <div className="mb-1 text-center text-[11px] font-bold uppercase tracking-widest text-zinc-300">
          {label}
        </div>
        <div
          className={`relative flex h-9 items-center justify-between overflow-hidden rounded border border-white/10 ${bgClass}`}
        >
          <div
            className={`absolute inset-y-0 left-0 transition-all duration-300 ${fillClass}`}
            style={{ width: `${pct}%` }}
          />
          <div className="relative z-10 flex items-center pl-1">
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => adjustBar(barKey, -5)}
                  className="p-1 text-white/80 hover:text-white"
                  title="-5"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustBar(barKey, -1)}
                  className="p-1 text-white/80 hover:text-white"
                  title="-1"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          <div className="font-mono-code relative z-10 flex items-center gap-1 text-sm font-extrabold text-white drop-shadow">
            <input
              type="number"
              readOnly={readOnly}
              value={bar.current}
              onChange={(e) =>
                updateSheet((p) => ({
                  ...p,
                  [barKey]: { ...p[barKey], current: Number(e.target.value) || 0 },
                }))
              }
              className="w-10 bg-transparent text-right outline-none"
            />
            <span>/</span>
            <input
              type="number"
              readOnly={readOnly}
              value={bar.max}
              onChange={(e) =>
                updateSheet((p) => ({
                  ...p,
                  [barKey]: { ...p[barKey], max: Math.max(1, Number(e.target.value) || 1) },
                }))
              }
              className="w-10 bg-transparent text-left outline-none"
            />
          </div>

          <div className="relative z-10 flex items-center pr-1">
            {!readOnly && (
              <>
                <button
                  type="button"
                  onClick={() => adjustBar(barKey, 1)}
                  className="p-1 text-white/80 hover:text-white"
                  title="+1"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => adjustBar(barKey, 5)}
                  className="p-1 text-white/80 hover:text-white"
                  title="+5"
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#111114] pb-16 text-zinc-100">
      {/* Cabeçalho Dossiê (inspirado em ref 2: formulário tabelado + foto 3x4 em destaque à direita) */}
      <header className="border-b-2 border-zinc-800 bg-[#141418]">
        <div className="mx-auto max-w-[1440px] px-4 py-3.5 sm:px-6">
          {/* Barra superior de ações */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-300 hover:border-purple-500 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Voltar aos Agentes</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyShareLink}
                title="Copiar link de visualização da ficha"
                className="inline-flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold text-zinc-200 hover:border-purple-500"
              >
                {copiedLink ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Share2 className="h-4 w-4" />
                )}
                <span className="hidden sm:inline">
                  {copiedLink ? 'Copiado!' : 'Compartilhar'}
                </span>
              </button>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(true)}
                  title="Configurações da ficha"
                  className="inline-flex items-center gap-1.5 rounded border border-purple-500/70 bg-purple-600/10 px-3 py-1.5 text-xs font-semibold text-zinc-100 hover:bg-purple-600/20"
                >
                  <Settings className="h-4 w-4 text-purple-400" />
                  <span>Configurações</span>
                </button>
              )}
            </div>
          </div>

          {/* Bloco Principal estilo Documento Oficial (Ref 2) */}
          <div className="flex flex-col-reverse gap-4 sm:flex-row sm:items-stretch">
            {/* Formulário Tabelado à esquerda */}
            <div className="flex flex-1 flex-col justify-between gap-2">
              {/* Linha título do documento */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-zinc-700 bg-[#18181c] px-3 py-1.5">
                <span className="font-typewriter text-xs font-bold uppercase tracking-[0.14em] text-white">
                  FICHA DE REGISTRO DE AGENTE — ORDO REALITAS
                </span>
                {localSheet.agentCode && (
                  <span className="font-mono-code text-xs font-bold tracking-widest text-purple-300">
                    DOC. Nº {localSheet.agentCode}
                  </span>
                )}
              </div>

              {/* Tabela Nome + Jogador */}
              <div className="grid border border-zinc-700 bg-[#18181c] sm:grid-cols-2">
                <div className="flex items-stretch border-b border-zinc-700 sm:border-b-0 sm:border-r">
                  <span className="flex w-24 shrink-0 items-center border-r border-zinc-700 bg-zinc-800/60 px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                    Nome:
                  </span>
                  <input
                    type="text"
                    readOnly={readOnly}
                    value={localSheet.name}
                    onChange={(e) =>
                      updateSheet((p) => ({ ...p, name: e.target.value }))
                    }
                    className="w-full bg-transparent px-3 py-1.5 text-base font-bold text-white outline-none"
                  />
                </div>
                <div className="flex items-stretch">
                  <span className="flex w-24 shrink-0 items-center border-r border-zinc-700 bg-zinc-800/60 px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                    Jogador:
                  </span>
                  <input
                    type="text"
                    readOnly={readOnly}
                    value={localSheet.playerName}
                    onChange={(e) =>
                      updateSheet((p) => ({ ...p, playerName: e.target.value }))
                    }
                    className="w-full bg-transparent px-3 py-1.5 text-sm text-zinc-200 outline-none"
                  />
                </div>
              </div>

              {/* Tabela Origem + Classe / Trilha */}
              <div className="grid border border-zinc-700 bg-[#18181c] sm:grid-cols-2">
                <div className="flex items-stretch border-b border-zinc-700 sm:border-b-0 sm:border-r">
                  <span className="flex w-24 shrink-0 items-center border-r border-zinc-700 bg-zinc-800/60 px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                    Origem:
                  </span>
                  <select
                    disabled={readOnly}
                    value={localSheet.origin}
                    onChange={(e) =>
                      updateSheet((p) =>
                        applyAutomaticProgression({
                          ...p,
                          origin: e.target.value,
                        })
                      )
                    }
                    className="w-full bg-transparent px-2.5 py-1.5 text-xs font-semibold text-zinc-200 outline-none"
                  >
                    <option value="" className="bg-[#18181c]">Sem origem</option>
                    {ORIGENS.map((o) => (
                      <option key={o.id} value={o.name} className="bg-[#18181c]">
                        {o.name} ({o.source})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-stretch">
                  <span className="flex w-24 shrink-0 items-center border-r border-zinc-700 bg-zinc-800/60 px-2.5 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                    Classe:
                  </span>
                  <div className="grid flex-1 grid-cols-2">
                    <div className="flex items-center border-r border-zinc-700">
                      <select
                        disabled={readOnly}
                        value={localSheet.className}
                        onChange={(e) =>
                          updateSheet((p) => {
                            const nextCls =
                              CLASSES.find((c) => c.name === e.target.value) ??
                              CLASSES[0];
                            return applyAutomaticProgression({
                              ...p,
                              className: e.target.value,
                              trailName: '',
                              stage:
                                e.target.value === 'Sobrevivente'
                                  ? p.stage ?? 1
                                  : undefined,
                              proficienciesText: nextCls.proficiencies,
                            });
                          })
                        }
                        className="w-full bg-transparent px-2.5 py-1.5 text-xs font-bold text-white outline-none"
                      >
                        {CLASSES.map((c) => (
                          <option key={c.name} value={c.name} className="bg-[#18181c]">
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="flex items-center">
                      <select
                        disabled={readOnly}
                        value={localSheet.trailName}
                        onChange={(e) =>
                          updateSheet((p) =>
                            applyAutomaticProgression({
                              ...p,
                              trailName: e.target.value,
                            })
                          )
                        }
                        className="w-full bg-transparent px-2.5 py-1.5 text-xs font-semibold text-purple-300 outline-none"
                      >
                        <option value="" className="bg-[#18181c]">Sem trilha</option>
                        {selectedClassObj.trails.map((t) => (
                          <option key={t.id} value={t.name} className="bg-[#18181c]">
                            {t.name} ({t.source})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Foto 3x4 em destaque à direita (estilo Ref 2) */}
            <button
              type="button"
              disabled={readOnly}
              onClick={() => {
                if (!readOnly) setShowSettingsModal(true);
              }}
              title={readOnly ? localSheet.name : 'Clique para alterar a foto do agente'}
              className="group relative mx-auto flex h-36 w-28 shrink-0 flex-col items-center justify-center overflow-hidden border-2 border-zinc-700 bg-zinc-900 shadow-md transition hover:border-purple-500 sm:mx-0 sm:h-auto sm:min-h-[132px] sm:w-32"
            >
              {localSheet.avatarUrl ? (
                <>
                  <img
                    src={localSheet.avatarUrl}
                    alt={localSheet.name}
                    className="h-full w-full object-cover"
                  />
                  {!readOnly && (
                    <span className="absolute inset-x-0 bottom-0 bg-black/75 py-1 text-center text-[10px] font-bold uppercase tracking-wider text-white opacity-0 transition group-hover:opacity-100">
                      Alterar Foto
                    </span>
                  )}
                </>
              ) : (
                <div className="flex flex-col items-center justify-center gap-1.5 p-2 text-zinc-500">
                  <User className="h-9 w-9" />
                  <span className="text-[10px] font-bold uppercase tracking-wider">
                    {readOnly ? 'Sem Foto' : 'Foto 3×4'}
                  </span>
                </div>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Corpo Principal em 3 Colunas (fiel ao CRIS) */}
      <main className="mx-auto grid max-w-[1440px] gap-6 px-4 pt-5 sm:px-6 lg:grid-cols-12">
        {/* ================= COLUNA 1: ATRIBUTOS, BARRAS E DEFESA ================= */}
        <section className="space-y-4 lg:col-span-3">
          <AttributePentagram
            attributes={localSheet.attributes}
            readOnly={readOnly}
            onChange={(nextAttrs) =>
              updateSheet((p) =>
                recalculateVitalsWithPassives({ ...p, attributes: nextAttrs })
              )
            }
            onRollAttribute={(_key, label, value) =>
              showRoll(rollOrdemTest(`Atributo: ${label}`, value, 0))
            }
          />

          {localSheet.className === 'Sobrevivente' &&
            (localSheet.stage ?? 1) >= 5 &&
            !readOnly && (
              <button
                type="button"
                onClick={() => setShowSpecialTrainingModal(true)}
                className="w-full rounded border-2 border-purple-500 bg-purple-600 px-3 py-2 text-center text-xs font-extrabold uppercase tracking-[0.18em] text-white shadow transition hover:bg-purple-500"
              >
                Treinamento Especial
              </button>
            )}

          {/* NÍVEL / NEX / ESTÁGIO / PE ou PD por turno / DESLOCAMENTO */}
          {(() => {
            const isSurvivor = localSheet.className === 'Sobrevivente';
            const usePD = Boolean(
              localSheet.useDetermination ?? localSheet.useHorrorRules
            );
            const useSepLevel =
              !isSurvivor &&
              Boolean(
                localSheet.separateLevelAndNex ?? localSheet.useHorrorRules
              );
            return (
              <>
                <div className="grid grid-cols-4 gap-2 text-center">
                  {isSurvivor ? (
                    <div>
                      <div className="mb-1 text-[10px] font-bold uppercase text-purple-300">
                        Estágio
                      </div>
                      <CompactSelect
                        disabled={readOnly}
                        value={String(localSheet.stage ?? 1)}
                        options={STAGE_OPTIONS}
                        onChange={(val) =>
                          updateSheet((p) =>
                            applyAutomaticProgression({
                              ...p,
                              stage: Math.max(1, Math.min(5, Number(val) || 1)),
                            })
                          )
                        }
                        buttonClassName="font-mono-code w-full rounded border border-purple-500/60 bg-zinc-900 py-1.5 text-center text-sm font-bold text-white outline-none focus:border-purple-400"
                      />
                    </div>
                  ) : (
                    <>
                      {useSepLevel && (
                        <div>
                          <div className="mb-1 text-[10px] font-bold uppercase text-zinc-400">
                            Nível
                          </div>
                          <CompactSelect
                            disabled={readOnly}
                            value={String(localSheet.level)}
                            options={LEVEL_OPTIONS}
                            onChange={(val) =>
                              updateSheet((p) =>
                                applyAutomaticProgression({
                                  ...p,
                                  level: Math.max(
                                    1,
                                    Math.min(20, Number(val) || 1)
                                  ),
                                })
                              )
                            }
                            buttonClassName="font-mono-code w-full rounded border border-zinc-600 bg-zinc-900 py-1.5 text-center text-sm font-bold text-white outline-none focus:border-purple-500"
                          />
                        </div>
                      )}

                      <div>
                        <div className="mb-1 text-[10px] font-bold uppercase text-zinc-400">
                          NEX (%)
                        </div>
                        {useSepLevel ? (
                          <input
                            type="number"
                            readOnly={readOnly}
                            value={localSheet.nex}
                            onChange={(e) =>
                              updateSheet((p) =>
                                applyAutomaticProgression({
                                  ...p,
                                  nex: Math.max(
                                    0,
                                    Math.min(99, Number(e.target.value) || 0)
                                  ),
                                })
                              )
                            }
                            className="font-mono-code w-full rounded border border-zinc-600 bg-zinc-900 py-1.5 text-center text-sm font-bold text-white outline-none focus:border-purple-500"
                          />
                        ) : (
                          <CompactSelect
                            disabled={readOnly}
                            value={String(localSheet.nex)}
                            options={NEX_OPTIONS}
                            onChange={(val) => {
                              const nextNex = Math.max(
                                5,
                                Math.min(99, Number(val) || 5)
                              );
                              updateSheet((p) =>
                                applyAutomaticProgression({
                                  ...p,
                                  nex: nextNex,
                                  level: nexToLevel(nextNex),
                                })
                              );
                            }}
                            buttonClassName="font-mono-code w-full rounded border border-zinc-600 bg-zinc-900 py-1.5 text-center text-sm font-bold text-white outline-none focus:border-purple-500"
                          />
                        )}
                      </div>
                    </>
                  )}

                  <div>
                    <div className="mb-1 text-[10px] font-bold uppercase text-zinc-400">
                      {usePD ? 'PD/Turno' : 'PE/Rod'}
                    </div>
                    <input
                      type="number"
                      readOnly={readOnly}
                      value={localSheet.pePerTurn}
                      onChange={(e) =>
                        updateSheet((p) => ({
                          ...p,
                          pePerTurn: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="font-mono-code w-full rounded border border-zinc-600 bg-zinc-900 py-1.5 text-center text-sm font-bold text-white outline-none focus:border-purple-500"
                    />
                  </div>

                  <div className={useSepLevel ? '' : 'col-span-2'}>
                    <div className="mb-1 whitespace-nowrap text-[10px] font-bold uppercase text-zinc-400">
                      Desloc. ({Math.floor(localSheet.movementMeters / 1.5)}q)
                    </div>
                    <div className="font-mono-code flex items-center justify-center gap-0.5 whitespace-nowrap rounded border border-zinc-600 bg-zinc-900 py-1.5 text-sm font-bold text-white">
                      <input
                        type="number"
                        readOnly={readOnly}
                        value={localSheet.movementMeters}
                        onChange={(e) =>
                          updateSheet((p) => ({
                            ...p,
                            movementMeters: Math.max(
                              0,
                              Number(e.target.value) || 0
                            ),
                          }))
                        }
                        className="w-8 bg-transparent text-right outline-none"
                      />
                      <span>m</span>
                    </div>
                  </div>
                </div>

                {/* Barras de Recursos */}
                <div className="space-y-3">
                  {renderResourceBar(
                    'Vida',
                    'hp',
                    'bg-red-950/70',
                    'bg-red-700'
                  )}
                  {usePD ? (
                    renderResourceBar(
                      'Determinação',
                      'pd',
                      'bg-cyan-950/70',
                      'bg-cyan-600'
                    )
                  ) : (
                    <>
                      {renderResourceBar(
                        'Pontos de Esforço',
                  'pe',
                  'bg-amber-950/70',
                  'bg-amber-600'
                )}
                  {renderResourceBar(
                    'Sanidade',
                    'san',
                    'bg-indigo-950/70',
                    'bg-indigo-600'
                  )}
                </>
              )}
            </div>
          </>
            );
          })()}

          {/* DEFESA / BLOQUEIO / ESQUIVA */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-[#17171c] p-3">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-14 w-12 items-center justify-center">
                <Shield className="h-14 w-12 stroke-[1.5] text-zinc-200" />
                <span className="font-mono-code absolute text-lg font-extrabold text-white">
                  {defenseTotal}
                </span>
              </div>
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wider text-white">
                  Defesa
                </div>
                <div className="font-mono-code mt-1 flex items-start gap-1 text-[10px] text-zinc-400">
                  <span className="pt-0.5 whitespace-nowrap">10+AGI+</span>
                  <div className="flex flex-col items-center">
                    <input
                      type="number"
                      readOnly={readOnly}
                      value={totalEquipDefense}
                      onChange={(e) => {
                        const nextTotal = Number(e.target.value) || 0;
                        updateSheet((p) => ({
                          ...p,
                          defenseEquip: nextTotal - equippedDefenseBonus,
                        }));
                      }}
                      title={
                        equippedDefenseBonus > 0
                          ? `Bônus de Equipamento (+${equippedDefenseBonus} de itens equipados)`
                          : 'Bônus de Equipamento'
                      }
                      className="w-8 border-b border-zinc-600 bg-transparent text-center text-xs font-bold text-white outline-none"
                    />
                    <span className="mt-0.5 text-[9px] text-zinc-400">
                      Equip.
                    </span>
                  </div>
                  <span className="pt-0.5">+</span>
                  <div className="flex flex-col items-center">
                    <input
                      type="number"
                      readOnly={readOnly}
                      value={totalOtherDefense}
                      onChange={(e) => {
                        const nextTotal = Number(e.target.value) || 0;
                        updateSheet((p) => ({
                          ...p,
                          defenseOther: nextTotal - passives.defense,
                        }));
                      }}
                      title={
                        passives.defense > 0
                          ? `Outros bônus (+${passives.defense} de habilidades passivas)`
                          : 'Outros bônus'
                      }
                      className="w-8 border-b border-zinc-600 bg-transparent text-center text-xs font-bold text-white outline-none"
                    />
                    <span className="mt-0.5 text-[9px] text-zinc-400">
                      Outros
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex gap-3 text-center">
              <div>
                <div className="text-[10px] font-bold uppercase text-zinc-400">
                  Bloqueio
                </div>
                <div className="font-mono-code mt-1 border-b border-zinc-600 px-2 text-sm font-extrabold text-white">
                  {blockTotal}
                </div>
              </div>
              <div>
                <div className="text-[10px] font-bold uppercase text-zinc-400">
                  Esquiva
                </div>
                <div className="font-mono-code mt-1 border-b border-zinc-600 px-2 text-sm font-extrabold text-white">
                  {dodgeTotal}
                </div>
              </div>
            </div>
          </div>

          {/* Proteção / Resistências / Proficiências */}
          <div className="space-y-2 text-xs">
            <div className="flex items-center gap-2 border-b border-zinc-800 pb-1">
              <span className="w-24 shrink-0 text-[10px] font-bold uppercase text-zinc-400">
                Proteção
              </span>
              <input
                type="text"
                readOnly={readOnly}
                value={localSheet.protectionText}
                onChange={(e) =>
                  updateSheet((p) => ({ ...p, protectionText: e.target.value }))
                }
                placeholder="Ex: Proteção Leve"
                className="w-full bg-transparent text-zinc-200 placeholder-zinc-600 outline-none"
              />
            </div>

            <div className="flex items-center gap-2 border-b border-zinc-800 pb-1">
              <span className="w-24 shrink-0 text-[10px] font-bold uppercase text-zinc-400">
                Resistências
              </span>
              <input
                type="text"
                readOnly={readOnly}
                value={localSheet.resistancesText}
                onChange={(e) =>
                  updateSheet((p) => ({
                    ...p,
                    resistancesText: e.target.value,
                  }))
                }
                placeholder="Ex: Mental 5, Sangue 5"
                className="w-full bg-transparent text-zinc-200 placeholder-zinc-600 outline-none"
              />
            </div>

            <div className="flex items-center gap-2 border-b border-zinc-800 pb-1">
              <span className="w-24 shrink-0 text-[10px] font-bold uppercase text-zinc-400">
                Proficiências
              </span>
              <input
                type="text"
                readOnly={readOnly}
                value={localSheet.proficienciesText}
                onChange={(e) =>
                  updateSheet((p) => ({
                    ...p,
                    proficienciesText: e.target.value,
                  }))
                }
                className="w-full bg-transparent text-zinc-200 outline-none"
              />
            </div>
          </div>
        </section>

        {/* ================= COLUNA 2: PERÍCIAS ================= */}
        <section className="rounded-xl border border-zinc-800/80 bg-[#151519] p-3.5 lg:col-span-4">
          <div className="mb-2 text-center text-xs font-extrabold uppercase tracking-[0.18em] text-zinc-200">
            Perícias
          </div>

          <div className="grid grid-cols-12 items-center border-b border-zinc-800 pb-1.5 text-[10px] font-bold uppercase text-zinc-500">
            <span className="col-span-5">Perícia</span>
            <span className="col-span-2 text-center">Dados</span>
            <span className="col-span-2 text-center">Bônus</span>
            <span className="col-span-2 text-center">Treino</span>
            <span className="col-span-1 text-center">Out.</span>
          </div>

          <div className="divide-y divide-zinc-800/40">
            {localSheet.skills.map((skill) => {
              const totalBonus = skill.training + skill.other;
              const attrVal = localSheet.attributes[skill.attribute];
              const colorClass = TRAINING_COLOR[skill.training];

              return (
                <div
                  key={skill.id}
                  className="grid grid-cols-12 items-center py-1 text-xs hover:bg-zinc-800/30"
                >
                  <button
                    type="button"
                    onClick={() =>
                      showRoll(
                        rollOrdemTest(
                          `${skill.name} (${ATTR_LABELS[skill.attribute]})`,
                          attrVal,
                          totalBonus
                        )
                      )
                    }
                    className={`col-span-5 flex items-center gap-1.5 truncate text-left font-medium transition hover:text-purple-300 ${colorClass}`}
                    title={`Rolar ${skill.name}`}
                  >
                    <Dices className="h-3.5 w-3.5 shrink-0 opacity-75" />
                    <span className="truncate">
                      {skill.name}
                      {skill.trainedOnly ? '*' : ''}
                      {skill.loadPenalty ? '+' : ''}
                    </span>
                  </button>

                  <div className="col-span-2 text-center">
                    <select
                      disabled={readOnly}
                      value={skill.attribute}
                      onChange={(e) =>
                        updateSheet((p) => ({
                          ...p,
                          skills: p.skills.map((s) =>
                            s.id === skill.id
                              ? { ...s, attribute: e.target.value as AttributeKey }
                              : s
                          ),
                        }))
                      }
                      className={`font-mono-code bg-transparent text-[11px] outline-none ${colorClass}`}
                    >
                      {(['agi', 'for', 'int', 'pre', 'vig'] as AttributeKey[]).map(
                        (k) => (
                          <option key={k} value={k} className="bg-[#18181c]">
                            ({ATTR_LABELS[k]})
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div
                    className={`font-mono-code col-span-2 text-center font-bold ${colorClass}`}
                  >
                    ({totalBonus >= 0 ? `+${totalBonus}` : totalBonus})
                  </div>

                  <div className="col-span-2 px-1 text-center">
                    <select
                      disabled={readOnly}
                      value={skill.training}
                      onChange={(e) =>
                        updateSheet((p) => ({
                          ...p,
                          skills: p.skills.map((s) =>
                            s.id === skill.id
                              ? {
                                  ...s,
                                  training: Number(
                                    e.target.value
                                  ) as TrainingDegree,
                                }
                              : s
                          ),
                        }))
                      }
                      className={`font-mono-code w-full border-b border-zinc-700 bg-transparent text-center text-xs outline-none ${colorClass}`}
                    >
                      <option value={0} className="bg-[#18181c] skill-train-0">
                        0
                      </option>
                      <option value={5} className="bg-[#18181c] skill-train-5">
                        5
                      </option>
                      <option value={10} className="bg-[#18181c] skill-train-10">
                        10
                      </option>
                      <option value={15} className="bg-[#18181c] skill-train-15">
                        15
                      </option>
                    </select>
                  </div>

                  <div className="col-span-1 px-0.5 text-center">
                    <SkillOtherInput
                      value={skill.other}
                      readOnly={readOnly}
                      colorClass={colorClass}
                      onCommit={(nextVal) =>
                        updateSheet((p) => ({
                          ...p,
                          skills: p.skills.map((s) =>
                            s.id === skill.id ? { ...s, other: nextVal } : s
                          ),
                        }))
                      }
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <p className="mt-2 text-[10px] italic text-zinc-500">
            + Penalidade de carga. * Somente treinada.
          </p>
        </section>

        {/* ================= COLUNA 3: ABAS (COMBATE / HABILIDADES / RITUAIS / INVENTÁRIO / DESCRIÇÃO) ================= */}
        <section className="flex flex-col space-y-4 lg:col-span-5">
          {/* Barra de Abas */}
          <div className="flex flex-wrap gap-1 border-b border-zinc-800 pb-2">
            {(
              [
                ['combate', 'COMBATE'],
                ['habilidades', 'HABILIDADES'],
                ['rituais', 'RITUAIS'],
                ['inventario', 'INVENTÁRIO'],
                ['descricao', 'DESCRIÇÃO'],
              ] as Array<[RightTab, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`rounded px-2.5 py-1.5 text-xs font-bold tracking-wider transition ${
                  activeTab === key
                    ? 'border-b-2 border-purple-500 bg-purple-600/15 text-white'
                    : 'text-zinc-400 hover:bg-zinc-800/60 hover:text-zinc-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* ---------- ABA COMBATE ---------- */}
          {activeTab === 'combate' && (
            <div className="space-y-4">
              <input
                type="text"
                value={attackFilter}
                onChange={(e) => setAttackFilter(e.target.value)}
                placeholder="Filtrar ataques"
                className="w-full border-b border-zinc-700 bg-transparent py-1.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
              />

              <form
                onSubmit={handleFreeRoll}
                className="flex items-center gap-2 border-b border-zinc-700 pb-1.5"
              >
                <input
                  type="text"
                  value={freeRollInput}
                  onChange={(e) => setFreeRollInput(e.target.value)}
                  placeholder="Rolar dados (ex: 2d6+4, 1d20+10)"
                  className="font-mono-code flex-1 bg-transparent text-sm text-white placeholder-zinc-500 outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg p-1.5 text-zinc-300 transition hover:bg-purple-600/20 hover:text-purple-300"
                  title="Rolar fórmula"
                >
                  <Dices className="h-5 w-5" />
                </button>
              </form>

              {!readOnly && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddBlankAttack}
                    className="rounded border border-purple-500 px-3.5 py-1.5 text-xs font-bold text-zinc-100 transition hover:bg-purple-600/20"
                  >
                    Novo Ataque
                  </button>
                </div>
              )}

              <div className="space-y-2.5">
                {localSheet.attacks
                  .filter((a) =>
                    a.name.toLowerCase().includes(attackFilter.toLowerCase())
                  )
                  .map((atk) => {
                    const open = expandedAttackId === atk.id;
                    const skill = localSheet.skills.find(
                      (s) => s.id === atk.skillId
                    );
                    const attrVal = skill
                      ? localSheet.attributes[skill.attribute]
                      : localSheet.attributes.for;
                    const totalAtkBonus =
                      (skill ? skill.training + skill.other : 0) +
                      atk.attackBonus;

                    return (
                      <div
                        key={atk.id}
                        className="rounded-lg border border-zinc-800 bg-[#1a1a1f]"
                      >
                        <div className="flex items-center justify-between gap-2 px-3.5 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAttackId(open ? null : atk.id)
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            {open ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                            )}
                            <div className="min-w-0">
                              <div className="truncate text-sm font-bold text-white">
                                {atk.name}
                              </div>
                              <div className="mt-0.5 flex flex-wrap gap-3 text-xs">
                                <span>
                                  <strong className="text-purple-400">
                                    Dano:
                                  </strong>{' '}
                                  <span className="font-mono-code text-zinc-200">
                                    {atk.damage}
                                  </span>
                                </span>
                                <span>
                                  <strong className="text-purple-400">
                                    Crítico:
                                  </strong>{' '}
                                  <span className="font-mono-code text-zinc-200">
                                    {atk.critical}
                                  </span>
                                </span>
                              </div>
                            </div>
                          </button>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                showRoll(
                                  rollOrdemTest(
                                    `Ataque: ${atk.name}`,
                                    attrVal,
                                    totalAtkBonus
                                  )
                                )
                              }
                              title={`Rolar teste de ataque (${attrVal}d20+${totalAtkBonus})`}
                              className="rounded-lg p-1.5 text-zinc-300 hover:bg-purple-600/20 hover:text-purple-300"
                            >
                              <Dices className="h-5 w-5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                showRoll(
                                  rollDiceFormula(`Dano: ${atk.name}`, atk.damage)
                                )
                              }
                              title={`Rolar dano (${atk.damage})`}
                              className="font-mono-code rounded border border-purple-500/40 bg-purple-600/15 px-2 py-1 text-[10px] font-bold text-purple-300 hover:bg-purple-600/30"
                            >
                              {atk.damage}
                            </button>
                          </div>
                        </div>

                        {open && (
                          <div className="space-y-2.5 border-t border-zinc-800 px-3.5 py-3 text-xs">
                            <div className="grid gap-2 sm:grid-cols-2">
                              <input
                                type="text"
                                readOnly={readOnly}
                                value={atk.name}
                                onChange={(e) =>
                                  updateSheet((p) => ({
                                    ...p,
                                    attacks: p.attacks.map((a) =>
                                      a.id === atk.id
                                        ? { ...a, name: e.target.value }
                                        : a
                                    ),
                                  }))
                                }
                                placeholder="Nome do ataque"
                                className="rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none"
                              />
                              <select
                                disabled={readOnly}
                                value={atk.skillId}
                                onChange={(e) =>
                                  updateSheet((p) => ({
                                    ...p,
                                    attacks: p.attacks.map((a) =>
                                      a.id === atk.id
                                        ? { ...a, skillId: e.target.value }
                                        : a
                                    ),
                                  }))
                                }
                                className="rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none"
                              >
                                <option value="luta">Perícia: Luta</option>
                                <option value="pontaria">
                                  Perícia: Pontaria
                                </option>
                                <option value="ocultismo">
                                  Perícia: Ocultismo
                                </option>
                              </select>
                            </div>
                            <div className="grid grid-cols-3 gap-2">
                              <input
                                type="text"
                                readOnly={readOnly}
                                value={atk.damage}
                                onChange={(e) =>
                                  updateSheet((p) => ({
                                    ...p,
                                    attacks: p.attacks.map((a) =>
                                      a.id === atk.id
                                        ? { ...a, damage: e.target.value }
                                        : a
                                    ),
                                  }))
                                }
                                placeholder="Dano (ex: 1d10)"
                                className="font-mono-code rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none"
                              />
                              <input
                                type="text"
                                readOnly={readOnly}
                                value={atk.critical}
                                onChange={(e) =>
                                  updateSheet((p) => ({
                                    ...p,
                                    attacks: p.attacks.map((a) =>
                                      a.id === atk.id
                                        ? { ...a, critical: e.target.value }
                                        : a
                                    ),
                                  }))
                                }
                                placeholder="Crítico (19/x2)"
                                className="font-mono-code rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none"
                              />
                              <input
                                type="number"
                                readOnly={readOnly}
                                value={atk.attackBonus}
                                onChange={(e) =>
                                  updateSheet((p) => ({
                                    ...p,
                                    attacks: p.attacks.map((a) =>
                                      a.id === atk.id
                                        ? {
                                            ...a,
                                            attackBonus:
                                              Number(e.target.value) || 0,
                                          }
                                        : a
                                    ),
                                  }))
                                }
                                placeholder="Bônus Atq"
                                className="font-mono-code rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none"
                              />
                            </div>
                            {!readOnly && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSheet((p) => ({
                                      ...p,
                                      attacks: p.attacks.filter(
                                        (a) => a.id !== atk.id
                                      ),
                                    }))
                                  }
                                  className="inline-flex items-center gap-1 text-xs text-rose-400 hover:underline"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Remover ataque
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* ---------- ABA HABILIDADES ---------- */}
          {activeTab === 'habilidades' && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={abilityFilter}
                  onChange={(e) => setAbilityFilter(e.target.value)}
                  placeholder="Filtrar habilidades"
                  className="flex-1 border-b border-zinc-700 bg-transparent py-1.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
                />
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setShowAbilityCatalog(true)}
                    className="rounded bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    Adicionar
                  </button>
                )}
              </div>

              {!readOnly && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddBlankAbility}
                    className="rounded border border-purple-500 px-3.5 py-1.5 text-xs font-bold text-zinc-100 hover:bg-purple-600/20"
                  >
                    Nova Habilidade
                  </button>
                </div>
              )}

              <div className="space-y-2">
                {localSheet.abilities
                  .filter((h) =>
                    h.name.toLowerCase().includes(abilityFilter.toLowerCase())
                  )
                  .map((ab) => {
                    const open = expandedAbilityId === ab.id;
                    const passive = getAbilityPassiveBonus(ab, localSheet);
                    const formatted = formatAbilityDescription(ab, ruleFlags);
                    return (
                      <div
                        key={ab.id}
                        className="rounded-lg border border-zinc-800 bg-[#1a1a1f]"
                      >
                        <div className="flex items-center justify-between gap-2 px-4 py-3">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAbilityId(open ? null : ab.id)
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            {open ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                            )}
                            <span className="truncate text-sm font-bold text-white">
                              {formatAbilityName(ab.name, ruleFlags)}
                            </span>
                            <SourceBadge source={ab.source} />
                            {formatted.adapted && (
                              <span className="shrink-0 rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] font-bold text-zinc-300">
                                Adaptada
                              </span>
                            )}
                          </button>

                          {passive && (
                            <button
                              type="button"
                              disabled={readOnly}
                              onClick={() =>
                                updateSheet((p) =>
                                  recalculateVitalsWithPassives({
                                    ...p,
                                    abilities: p.abilities.map((a) =>
                                      a.id === ab.id
                                        ? { ...a, active: !a.active }
                                        : a
                                    ),
                                  })
                                )
                              }
                              title={
                                ab.active
                                  ? `Automação ativa (${passive.label}) — clique para desativar`
                                  : `Automação desativada (${passive.label}) — clique para ativar`
                              }
                              className={`inline-flex shrink-0 items-center gap-1 rounded p-1 transition ${
                                ab.active
                                  ? 'text-purple-400 hover:bg-purple-600/15'
                                  : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-300'
                              }`}
                            >
                              <Cpu className="h-5 w-5" />
                            </button>
                          )}
                        </div>

                        {open && (
                          <div className="space-y-3 border-t border-purple-500/40 px-4 py-3 text-xs text-zinc-200">
                            <p className="whitespace-pre-line text-[13px] leading-relaxed">
                              {formatted.text || 'Sem descrição.'}
                            </p>
                            {passive && (
                              <div className="text-[11px] font-bold text-zinc-400">
                                Automação passiva: {passive.label} (
                                {ab.active ? 'Ativada' : 'Desativada'})
                              </div>
                            )}
                            {!readOnly && (
                              <div className="flex items-center justify-between pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSheet((p) =>
                                      recalculateVitalsWithPassives({
                                        ...p,
                                        abilities: p.abilities.filter(
                                          (a) => a.id !== ab.id
                                        ),
                                      })
                                    )
                                  }
                                  className="text-xs font-bold text-rose-400 hover:underline"
                                >
                                  Remover
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingAbility({ ...ab })}
                                  className="text-xs font-bold text-emerald-400 hover:underline"
                                >
                                  Editar
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* ---------- ABA RITUAIS ---------- */}
          {activeTab === 'rituais' && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={ritualFilter}
                  onChange={(e) => setRitualFilter(e.target.value)}
                  placeholder="Filtrar rituais"
                  className="flex-1 border-b border-zinc-700 bg-transparent py-1.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
                />
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setShowRitualCatalog(true)}
                    className="rounded bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    Adicionar
                  </button>
                )}
              </div>

              {/* Bloco de Capacidade de Rituais (estilo Inventário) */}
              <div className="space-y-2.5 rounded-lg border border-zinc-800 bg-[#1a1a1f] p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      DT de Rituais
                    </span>
                    <div className="font-mono-code rounded border border-zinc-600 bg-zinc-900 px-3 py-1 text-sm font-extrabold text-white">
                      {ritualDT}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Círculo Máx.
                    </span>
                    <div className="font-mono-code rounded border border-zinc-600 bg-zinc-900 px-3 py-1 text-sm font-extrabold text-white">
                      {ritualCapacity.maxCircle > 0
                        ? `${ritualCapacity.maxCircle}º`
                        : '—'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Capacidade
                    </span>
                    <div
                      className={`font-mono-code rounded border px-3 py-1 text-sm font-extrabold ${
                        ritualCapacity.knownCount > ritualCapacity.knownLimit
                          ? 'border-rose-500/50 bg-rose-500/15 text-rose-400'
                          : 'border-zinc-600 bg-zinc-900 text-white'
                      }`}
                    >
                      {ritualCapacity.knownCount} / {ritualCapacity.knownLimit}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-[142px_repeat(4,minmax(0,1fr))] items-center gap-2">
                  <span className="whitespace-nowrap text-[10px] font-bold uppercase text-zinc-400">
                    Limite Máx. (1º–4º)
                  </span>
                  {ritualCapacity.maxByCircle.map((lim, i) => (
                    <div
                      key={i}
                      className="font-mono-code rounded border border-zinc-700 bg-zinc-900 py-1 text-center text-xs font-bold text-zinc-300"
                      title={`Máximo possível de rituais de ${i + 1}º círculo`}
                    >
                      {lim}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-[142px_repeat(4,minmax(0,1fr))] items-center gap-2">
                  <span className="whitespace-nowrap text-[10px] font-bold uppercase text-zinc-400">
                    Conhecidos (1º–4º)
                  </span>
                  {ritualCapacity.knownByCircle.map((cnt, i) => {
                    const over = ritualCapacity.circleExceeded[i];
                    return (
                      <div
                        key={i}
                        className={`font-mono-code rounded border py-1 text-center text-xs font-bold ${
                          over
                            ? 'border-rose-500/60 bg-rose-500/15 text-rose-400'
                            : 'border-zinc-700 bg-zinc-900 text-white'
                        }`}
                        title={
                          over
                            ? `Excedeu o limite de rituais de ${i + 1}º círculo (máx. ${ritualCapacity.maxByCircle[i]})`
                            : `${cnt} ritual(is) de ${i + 1}º círculo`
                        }
                      >
                        {cnt}
                      </div>
                    );
                  })}
                </div>

                {ritualCapacity.hasGrimoire && (
                  <div className="flex items-center justify-between gap-2 border-t border-zinc-800 pt-2">
                    <span className="text-[10px] font-bold uppercase text-purple-300">
                      Grimório Ritualístico (Graduado)
                    </span>
                    <div
                      className={`font-mono-code rounded border px-3 py-0.5 text-xs font-extrabold ${
                        ritualCapacity.grimoireCount >
                        ritualCapacity.grimoireLimit
                          ? 'border-rose-500/50 bg-rose-500/15 text-rose-400'
                          : 'border-purple-500/50 bg-purple-600/15 text-purple-300'
                      }`}
                    >
                      {ritualCapacity.grimoireCount} /{' '}
                      {ritualCapacity.grimoireLimit}
                    </div>
                  </div>
                )}

                {ritualCapacity.breakdown.length > 0 && (
                  <div className="text-[10px] text-zinc-400">
                    {ritualCapacity.breakdown.join(' • ')}
                  </div>
                )}
              </div>

              {!readOnly && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleAddBlankRitual}
                    className="rounded border border-purple-500 px-3.5 py-1.5 text-xs font-bold text-zinc-100 hover:bg-purple-600/20"
                  >
                    Novo Ritual
                  </button>
                </div>
              )}

              {(() => {
                const matchingRituals = localSheet.rituals.filter((r) =>
                  r.name.toLowerCase().includes(ritualFilter.toLowerCase())
                );
                const knownList = ritualCapacity.hasGrimoire
                  ? matchingRituals.filter((r) => !r.inGrimoire)
                  : matchingRituals;
                const grimoireList = ritualCapacity.hasGrimoire
                  ? matchingRituals.filter((r) => r.inGrimoire)
                  : [];

                const renderRitualCard = (rit: AgentRitual) => {
                  const open = expandedRitualId === rit.id;
                  return (
                    <div
                      key={rit.id}
                      className="rounded-lg border border-zinc-800 bg-[#1a1a1f]"
                    >
                      <div className="px-4 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedRitualId(open ? null : rit.id)
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            {open ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                            )}
                            <span className="truncate text-sm font-bold text-white">
                              {rit.name}
                            </span>
                            <span className="shrink-0 rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-purple-300">
                              {rit.element} {rit.circle}º
                            </span>
                            <SourceBadge source={rit.source} />
                          </button>

                          {ritualCapacity.hasGrimoire && !readOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                updateSheet((p) => ({
                                  ...p,
                                  rituals: p.rituals.map((x) =>
                                    x.id === rit.id
                                      ? { ...x, inGrimoire: !x.inGrimoire }
                                      : x
                                  ),
                                }))
                              }
                              className="shrink-0 rounded border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-zinc-300 hover:border-purple-500 hover:text-white"
                              title={
                                rit.inGrimoire
                                  ? 'Mover para Rituais Conhecidos'
                                  : 'Guardar no Grimório Ritualístico'
                              }
                            >
                              {rit.inGrimoire ? '↩ Conhecidos' : 'Grimório →'}
                            </button>
                          )}
                        </div>

                        {/* Rolagens rápidas Normal / Discente / Verdadeiro */}
                        {(rit.normalRoll ||
                          rit.discenteRoll ||
                          rit.verdadeiroRoll) && (
                          <div className="mt-2.5 flex flex-wrap gap-5 pl-6 text-xs">
                            {rit.normalRoll && (
                              <button
                                type="button"
                                onClick={() =>
                                  showRoll(
                                    rollDiceFormula(
                                      `${rit.name} (Normal)`,
                                      rit.normalRoll
                                    )
                                  )
                                }
                                className="text-left hover:text-purple-300"
                              >
                                <div className="text-[10px] font-bold uppercase text-zinc-400">
                                  Normal
                                </div>
                                <div className="font-mono-code inline-flex items-center gap-1 font-bold text-white">
                                  {rit.normalRoll}
                                  <Dices className="h-3.5 w-3.5 text-zinc-400" />
                                </div>
                              </button>
                            )}
                            {rit.discenteRoll && (
                              <button
                                type="button"
                                onClick={() =>
                                  showRoll(
                                    rollDiceFormula(
                                      `${rit.name} (Discente)`,
                                      rit.discenteRoll
                                    )
                                  )
                                }
                                className="text-left hover:text-purple-300"
                              >
                                <div className="text-[10px] font-bold uppercase text-zinc-400">
                                  Discente
                                </div>
                                <div className="font-mono-code inline-flex items-center gap-1 font-bold text-white">
                                  {rit.discenteRoll}
                                  <Dices className="h-3.5 w-3.5 text-zinc-400" />
                                </div>
                              </button>
                            )}
                            {rit.verdadeiroRoll && (
                              <button
                                type="button"
                                onClick={() =>
                                  showRoll(
                                    rollDiceFormula(
                                      `${rit.name} (Verdadeiro)`,
                                      rit.verdadeiroRoll
                                    )
                                  )
                                }
                                className="text-left hover:text-purple-300"
                              >
                                <div className="text-[10px] font-bold uppercase text-zinc-400">
                                  Verdadeiro
                                </div>
                                <div className="font-mono-code inline-flex items-center gap-1 font-bold text-white">
                                  {rit.verdadeiroRoll}
                                  <Dices className="h-3.5 w-3.5 text-zinc-400" />
                                </div>
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {open && (
                        <div className="space-y-2 border-t border-zinc-800 px-4 py-3 text-xs text-zinc-300">
                          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
                            <div className="space-y-0.5">
                              <div>
                                <strong className="text-purple-400">
                                  Execução:
                                </strong>{' '}
                                {rit.execution}
                              </div>
                              <div>
                                <strong className="text-purple-400">
                                  Alcance:
                                </strong>{' '}
                                {rit.range}
                              </div>
                              <div>
                                <strong className="text-purple-400">
                                  Alvo:
                                </strong>{' '}
                                {rit.target}
                              </div>
                              <div>
                                <strong className="text-purple-400">
                                  Duração:
                                </strong>{' '}
                                {rit.duration}
                              </div>
                              {rit.resistance && (
                                <div>
                                  <strong className="text-purple-400">
                                    Resistência:
                                  </strong>{' '}
                                  {rit.resistance}
                                </div>
                              )}
                            </div>
                            {rit.symbolUrl && (
                              <img
                                src={rit.symbolUrl}
                                alt={rit.name}
                                className="h-20 w-20 shrink-0 object-contain invert"
                              />
                            )}
                          </div>
                          <p className="whitespace-pre-line leading-relaxed text-zinc-200">
                            {rit.description}
                          </p>
                          {rit.discente && (
                            <p className="whitespace-pre-line leading-relaxed text-purple-200/90">
                              {rit.discente}
                            </p>
                          )}
                          {rit.verdadeiro && (
                            <p className="whitespace-pre-line leading-relaxed text-purple-300">
                              {rit.verdadeiro}
                            </p>
                          )}
                          {!readOnly && (
                            <div className="flex justify-end pt-1">
                              <button
                                type="button"
                                onClick={() =>
                                  updateSheet((p) => ({
                                    ...p,
                                    rituals: p.rituals.filter(
                                      (x) => x.id !== rit.id
                                    ),
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-rose-400 hover:underline"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remover ritual
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                };

                return (
                  <div className="space-y-4">
                    <div className="space-y-2.5">
                      {knownList.map(renderRitualCard)}
                      {knownList.length === 0 && (
                        <p className="py-2 text-center text-xs text-zinc-500">
                          Nenhum ritual conhecido cadastrado.
                        </p>
                      )}
                    </div>

                    {ritualCapacity.hasGrimoire && (
                      <div className="space-y-2.5 border-t-2 border-zinc-800 pt-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-typewriter text-xs font-extrabold uppercase tracking-wider text-purple-300">
                            Grimório Ritualístico ({ritualCapacity.grimoireCount}{' '}
                            / {ritualCapacity.grimoireLimit})
                          </span>
                          <span className="text-[10px] text-zinc-400">
                            Use &ldquo;Grimório →&rdquo; para guardar aqui
                          </span>
                        </div>
                        {grimoireList.map(renderRitualCard)}
                        {grimoireList.length === 0 && (
                          <p className="rounded border border-dashed border-zinc-700 py-4 text-center text-xs text-zinc-500">
                            Nenhum ritual armazenado no Grimório ainda.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          )}

          {/* ---------- ABA INVENTÁRIO ---------- */}
          {activeTab === 'inventario' && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={itemFilter}
                  onChange={(e) => setItemFilter(e.target.value)}
                  placeholder="Filtrar itens"
                  className="flex-1 border-b border-zinc-700 bg-transparent py-1.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-purple-500"
                />
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setShowEquipCatalog(true)}
                    className="rounded bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    Adicionar
                  </button>
                )}
              </div>

              {/* Prestígio / Patente / Limites / Carga */}
              <div className="space-y-2.5 rounded-xl border border-zinc-800 bg-[#17171c] p-3 text-xs">
                <div className="grid grid-cols-12 items-center gap-2">
                  <span className="col-span-4 text-[10px] font-bold uppercase text-zinc-400">
                    Pontos de Prestígio
                  </span>
                  <input
                    type="number"
                    readOnly={readOnly}
                    value={localSheet.prestigePoints}
                    onChange={(e) =>
                      updateSheet((p) => ({
                        ...p,
                        prestigePoints: Number(e.target.value) || 0,
                      }))
                    }
                    className="font-mono-code col-span-2 rounded border border-zinc-600 bg-zinc-900 py-1 text-center font-bold text-white outline-none"
                  />
                  <span className="col-span-2 text-right text-[10px] font-bold uppercase text-zinc-400">
                    Patente
                  </span>
                  <select
                    disabled={readOnly}
                    value={localSheet.rank}
                    onChange={(e) => {
                      const nextRank = e.target.value as AgentRank;
                      const preset = RANK_PRESETS[nextRank];
                      updateSheet((p) => ({
                        ...p,
                        rank: nextRank,
                        creditLimit: preset.credit,
                        itemLimits: preset.limits,
                      }));
                    }}
                    className="col-span-4 rounded border border-zinc-600 bg-zinc-900 px-2 py-1 font-bold text-white outline-none"
                  >
                    {(Object.keys(RANK_PRESETS) as AgentRank[]).map((rk) => (
                      <option key={rk} value={rk}>
                        {rk}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-12 items-center gap-1.5 text-center">
                  <span className="col-span-4 text-left text-[10px] font-bold uppercase text-zinc-400">
                    Limite (I / II / III / IV)
                  </span>
                  {localSheet.itemLimits.map((lim, idx) => (
                    <input
                      key={idx}
                      type="number"
                      readOnly={readOnly}
                      value={lim}
                      onChange={(e) => {
                        const next: [number, number, number, number] = [
                          ...localSheet.itemLimits,
                        ];
                        next[idx] = Math.max(0, Number(e.target.value) || 0);
                        updateSheet((p) => ({ ...p, itemLimits: next }));
                      }}
                      className="font-mono-code col-span-2 rounded border border-zinc-600 bg-zinc-900 py-1 text-center font-bold text-white outline-none"
                    />
                  ))}
                </div>

                <div className="grid grid-cols-12 items-center gap-1.5 text-center">
                  <span className="col-span-4 text-left text-[10px] font-bold uppercase text-zinc-400">
                    No Inventário
                  </span>
                  {categoryCounts.map((cnt, idx) => {
                    const over = cnt > localSheet.itemLimits[idx];
                    return (
                      <div
                        key={idx}
                        className={`font-mono-code col-span-2 rounded border py-1 font-bold ${
                          over
                            ? 'border-rose-500 bg-rose-950/50 text-rose-300'
                            : 'border-zinc-700 bg-zinc-900/70 text-zinc-200'
                        }`}
                      >
                        {cnt}
                      </div>
                    );
                  })}
                </div>

                <div className="grid grid-cols-12 items-center gap-2 pt-1">
                  <span className="col-span-3 text-[10px] font-bold uppercase text-zinc-400">
                    Crédito
                  </span>
                  <select
                    disabled={readOnly}
                    value={localSheet.creditLimit}
                    onChange={(e) =>
                      updateSheet((p) => ({
                        ...p,
                        creditLimit: e.target.value as CreditLimit,
                      }))
                    }
                    className="col-span-3 rounded border border-zinc-600 bg-zinc-900 px-2 py-1 font-bold text-white outline-none"
                  >
                    {(['Baixo', 'Médio', 'Alto', 'Ilimitado'] as CreditLimit[]).map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                  <span className="col-span-3 text-right text-[10px] font-bold uppercase text-zinc-400">
                    Carga Máx.
                  </span>
                  <div
                    className={`font-mono-code col-span-3 rounded border py-1 text-center font-bold ${
                      currentLoad > maxLoad
                        ? 'border-rose-500 bg-rose-950/60 text-rose-300'
                        : 'border-zinc-600 bg-zinc-900 text-white'
                    }`}
                  >
                    {currentLoad} / {maxLoad}
                  </div>
                </div>
              </div>

              {!readOnly && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-[10px] font-bold uppercase text-zinc-400">
                    Novo
                  </span>
                  {(
                    [
                      'Arma',
                      'Munição',
                      'Proteção',
                      'Geral',
                      'Item Amaldiçoado',
                    ] as AgentInventoryItem['type'][]
                  ).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleAddBlankItem(t)}
                      className="rounded border border-purple-500/70 px-2.5 py-1 text-[11px] font-semibold text-zinc-200 hover:bg-purple-600/20"
                    >
                      {t === 'Item Amaldiçoado' ? 'Item Amald.' : t}
                    </button>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                {localSheet.inventory
                  .filter((it) =>
                    it.name.toLowerCase().includes(itemFilter.toLowerCase())
                  )
                  .map((it) => {
                    const open = expandedItemId === it.id;
                    return (
                      <div
                        key={it.id}
                        className="rounded-lg border border-zinc-800 bg-[#1a1a1f]"
                      >
                        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedItemId(open ? null : it.id)
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            {open ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="truncate text-sm font-bold text-white">
                                  {it.name}
                                </span>
                                <SourceBadge source={it.source} />
                              </div>
                              <div className="mt-0.5 flex flex-wrap gap-3 text-xs text-zinc-400">
                                {getItemDefenseBonus(it) > 0 && (
                                  <span>
                                    <strong className="text-purple-400">
                                      Defesa:
                                    </strong>{' '}
                                    +{getItemDefenseBonus(it)}
                                  </span>
                                )}
                                <span>
                                  <strong className="text-purple-400">
                                    Categoria:
                                  </strong>{' '}
                                  {it.category}
                                </span>
                                <span>
                                  <strong className="text-purple-400">
                                    Espaços:
                                  </strong>{' '}
                                  {it.spaces}
                                </span>
                                {it.damage && (
                                  <span>
                                    <strong className="text-purple-400">
                                      Dano:
                                    </strong>{' '}
                                    {it.damage}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>

                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() =>
                              updateSheet((p) => ({
                                ...p,
                                inventory: p.inventory.map((x) =>
                                  x.id === it.id
                                    ? { ...x, equipped: !x.equipped }
                                    : x
                                ),
                              }))
                            }
                            title={it.equipped ? 'Equipado' : 'Não equipado'}
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border transition ${
                              it.equipped
                                ? 'border-purple-400 bg-purple-600/30 text-purple-200'
                                : 'border-zinc-700 bg-zinc-900 text-transparent'
                            }`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        {open && (
                          <div className="space-y-2 border-t border-zinc-800 px-3.5 py-3 text-xs text-zinc-300">
                            {!readOnly ? (
                              <>
                                <div className="grid grid-cols-12 gap-2">
                                  <input
                                    type="text"
                                    value={it.name}
                                    onChange={(e) =>
                                      updateSheet((p) => ({
                                        ...p,
                                        inventory: p.inventory.map((x) =>
                                          x.id === it.id
                                            ? { ...x, name: e.target.value }
                                            : x
                                        ),
                                      }))
                                    }
                                    className="col-span-6 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-white outline-none"
                                  />
                                  <select
                                    value={it.category}
                                    onChange={(e) =>
                                      updateSheet((p) => ({
                                        ...p,
                                        inventory: p.inventory.map((x) =>
                                          x.id === it.id
                                            ? {
                                                ...x,
                                                category: e.target
                                                  .value as AgentInventoryItem['category'],
                                              }
                                            : x
                                        ),
                                      }))
                                    }
                                    className="col-span-3 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-white outline-none"
                                  >
                                    {['0', 'I', 'II', 'III', 'IV'].map((c) => (
                                      <option key={c} value={c}>
                                        Cat {c}
                                      </option>
                                    ))}
                                  </select>
                                  <input
                                    type="number"
                                    value={it.spaces}
                                    onChange={(e) =>
                                      updateSheet((p) => ({
                                        ...p,
                                        inventory: p.inventory.map((x) =>
                                          x.id === it.id
                                            ? {
                                                ...x,
                                                spaces:
                                                  Number(e.target.value) || 0,
                                              }
                                            : x
                                        ),
                                      }))
                                    }
                                    title="Espaços (aceita negativos ex: -2 para mochila)"
                                    className="font-mono-code col-span-3 rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-center text-white outline-none"
                                  />
                                </div>
                                <textarea
                                  rows={2}
                                  value={it.description}
                                  onChange={(e) =>
                                    updateSheet((p) => ({
                                      ...p,
                                      inventory: p.inventory.map((x) =>
                                        x.id === it.id
                                          ? {
                                              ...x,
                                              description: e.target.value,
                                            }
                                          : x
                                      ),
                                    }))
                                  }
                                  placeholder="Descrição, modificações ou maldições..."
                                  className="w-full rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-zinc-200 outline-none"
                                />
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateSheet((p) => ({
                                        ...p,
                                        inventory: p.inventory.filter(
                                          (x) => x.id !== it.id
                                        ),
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 text-rose-400 hover:underline"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                    Remover item
                                  </button>
                                </div>
                              </>
                            ) : (
                              <p>{it.description}</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* ---------- ABA DESCRIÇÃO ---------- */}
          {activeTab === 'descricao' && (
            <div className="space-y-3.5">
              {(
                [
                  ['notes', 'Anotações', 'Anotações pessoais do agente...'],
                  [
                    'appearance',
                    'Aparência',
                    'Nome, gênero, idade, descrição física...',
                  ],
                  [
                    'personality',
                    'Personalidade',
                    'Traços marcantes, opiniões, ideais...',
                  ],
                  [
                    'history',
                    'Histórico',
                    'Infância, relação com a família, contato com o Paranormal...',
                  ],
                  [
                    'objective',
                    'Objetivo',
                    'Por que ele faz parte da Ordem? Por que luta contra o Outro Lado?',
                  ],
                ] as const
              ).map(([field, title, placeholder]) => (
                <div key={field}>
                  <label className="mb-1 block text-xs font-bold text-zinc-200">
                    {title}
                  </label>
                  <textarea
                    rows={3}
                    readOnly={readOnly}
                    value={localSheet.description[field]}
                    onChange={(e) =>
                      updateSheet((p) => ({
                        ...p,
                        description: {
                          ...p.description,
                          [field]: e.target.value,
                        },
                      }))
                    }
                    placeholder={placeholder}
                    className="w-full resize-y rounded-lg border border-zinc-800 bg-[#1a1a1f] px-3 py-2 text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-purple-500"
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* Toast flutuante de Rolagem de Dados */}
      {rollToast && (
        <div className="fixed bottom-5 right-5 z-50 w-72 rounded-xl border border-purple-500/50 bg-[#16161c]/95 p-4 shadow-2xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-purple-300">
                {rollToast.label}
              </div>
              <div className="font-mono-code text-[11px] text-zinc-400">
                {rollToast.formula}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRollToast(null)}
              className="rounded p-0.5 text-zinc-500 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <div className="font-mono-code text-xs text-zinc-300">
              [{rollToast.rolls.join(', ')}]
              {rollToast.bonus !== 0 && (
                <span className="text-zinc-400">
                  {' '}
                  {rollToast.bonus > 0
                    ? `+ ${rollToast.bonus}`
                    : `- ${Math.abs(rollToast.bonus)}`}
                </span>
              )}
            </div>
            <div
              className={`font-mono-code text-3xl font-black ${
                rollToast.isCrit
                  ? 'text-emerald-400'
                  : rollToast.isFumble
                    ? 'text-rose-400'
                    : 'text-white'
              }`}
            >
              {rollToast.total}
            </div>
          </div>
        </div>
      )}

      {/* Modais de Catálogo */}
      {showRitualCatalog && (
        <RitualCatalogModal
          onAdd={handleAddCatalogRitual}
          onClose={() => setShowRitualCatalog(false)}
        />
      )}
      {showAbilityCatalog && (
        <AbilityCatalogModal
          onAdd={handleAddCatalogAbility}
          onClose={() => setShowAbilityCatalog(false)}
        />
      )}
      {showEquipCatalog && (
        <EquipmentCatalogModal
          onAddItem={handleAddCatalogEquip}
          onClose={() => setShowEquipCatalog(false)}
        />
      )}

      {/* Modal Treinamento Especial (Sobrevivente Estágio 5 -> Agente) */}
      {showSpecialTrainingModal && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowSpecialTrainingModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-3xl rounded-xl border border-zinc-800 bg-[#18181c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <div>
                <h3 className="text-base font-bold uppercase tracking-wider text-white">
                  Treinamento Especial — Recrutamento na Ordem
                </h3>
                <p className="mt-1 text-xs text-zinc-400">
                  Escolha a classe de Agente para seu Sobrevivente Estágio 5
                  (SaHp33). Você mantém seus PV/PE/SAN/PD e habilidades de
                  Sobrevivente acumulados, soma os bônus de transição abaixo e
                  passa a subir de NEX/Nível na nova classe.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSpecialTrainingModal(false)}
                className="rounded p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    name: 'Combatente' as const,
                    desc: 'Treinado para lutar com todo tipo de armas e encarar o perigo de frente. Especialista em combate direto, resistência física e linha de frente.',
                    transitionText: ruleFlags.useDetermination
                      ? '+8 PV • +2 PD'
                      : '+8 PV',
                    bonusNote:
                      localSheet.trailName === 'Durão'
                        ? 'Perde Pancada Forte, mas reduz o custo de Ataque Especial em -1 PE/PD.'
                        : '',
                  },
                  {
                    name: 'Especialista' as const,
                    desc: 'Agente versátil que resolve problemas com engenhosidade, perícias treinadas, investigação e tática em campo.',
                    transitionText: ruleFlags.useDetermination
                      ? '+4 PV • +4 PD'
                      : '+4 PV • +1 PE • +4 SAN',
                    bonusNote:
                      localSheet.trailName === 'Esperto'
                        ? 'Perde Entendido, mas reduz o custo de Perito em -1 PE/PD.'
                        : '',
                  },
                  {
                    name: 'Ocultista' as const,
                    desc: 'Estudioso do Outro Lado capaz de conjurar rituais paranormais poderosos para enfrentar ameaças sobrenaturais.',
                    transitionText: ruleFlags.useDetermination
                      ? '+6 PD'
                      : '+2 PE • +8 SAN',
                    bonusNote:
                      localSheet.trailName === 'Esotérico'
                        ? 'Soma o ritual de Iniciado aos 3 rituais de Escolhido pelo Outro Lado (4 rituais).'
                        : '',
                  },
                ]
              ).map((opt) => {
                const cls = CLASSES.find((c) => c.name === opt.name)!;
                const usePD = ruleFlags.useDetermination;
                return (
                  <div
                    key={opt.name}
                    className="flex flex-col justify-between rounded-lg border border-zinc-700 bg-zinc-900 p-4"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-extrabold uppercase text-white">
                          {opt.name}
                        </h4>
                        <SourceBadge source={cls.source} />
                      </div>
                      <div className="mt-2 rounded border border-zinc-700 bg-zinc-800/60 px-2 py-1 text-[11px] font-bold text-white">
                        Transição: {opt.transitionText}
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-zinc-300">
                        {opt.desc}
                      </p>
                      <div className="mt-3 space-y-1 border-t border-zinc-800 pt-2 text-[11px] text-zinc-400">
                        <div>
                          <strong className="text-rose-400">Por NEX/Nível:</strong>{' '}
                          +{cls.pvPerLevel}+VIG PV
                        </div>
                        {usePD ? (
                          <div>
                            <strong className="text-teal-400">PD:</strong>{' '}
                            +{cls.pdPerLevel}+PRE/nív
                          </div>
                        ) : (
                          <>
                            <div>
                              <strong className="text-amber-400">PE:</strong>{' '}
                              +{cls.pePerLevel}+PRE/nív
                            </div>
                            <div>
                              <strong className="text-sky-400">SAN:</strong>{' '}
                              +{cls.sanPerLevel}/nív
                            </div>
                          </>
                        )}
                        <div>
                          <strong>Proficiências:</strong> {cls.proficiencies}
                        </div>
                      </div>
                      {opt.bonusNote && (
                        <div className="mt-2 rounded border border-purple-500/40 bg-purple-600/10 p-2 text-[11px] font-semibold text-purple-300">
                          {opt.bonusNote}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        updateSheet((p) => applySpecialTraining(p, opt.name));
                        setShowSpecialTrainingModal(false);
                      }}
                      className="mt-4 w-full rounded bg-purple-600 px-3 py-2 text-xs font-bold uppercase text-white hover:bg-purple-500"
                    >
                      Tornar-se {opt.name}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal Editar Habilidade */}
      {editingAbility && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditingAbility(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-2xl rounded-xl border border-zinc-800 bg-[#18181c] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white">Editar Habilidade</h3>
              <button
                type="button"
                onClick={() => setEditingAbility(null)}
                className="rounded p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-bold uppercase text-zinc-400">
                  Nome*
                </label>
                <input
                  type="text"
                  value={editingAbility.name}
                  onChange={(e) =>
                    setEditingAbility((prev) =>
                      prev ? { ...prev, name: e.target.value } : null
                    )
                  }
                  className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm font-bold text-white outline-none focus:border-purple-500"
                />
              </div>

              <div>
                <label className="mb-1 block font-bold uppercase text-zinc-400">
                  Descrição*
                </label>
                <textarea
                  rows={8}
                  value={editingAbility.description}
                  onChange={(e) =>
                    setEditingAbility((prev) =>
                      prev ? { ...prev, description: e.target.value } : null
                    )
                  }
                  className="w-full rounded border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm leading-relaxed text-zinc-200 outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAbility(null)}
                className="rounded border border-zinc-700 px-4 py-2 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!editingAbility.name.trim()}
                onClick={() => {
                  updateSheet((p) => ({
                    ...p,
                    abilities: p.abilities.map((a) =>
                      a.id === editingAbility.id
                        ? {
                            ...a,
                            name: editingAbility.name.trim(),
                            description: editingAbility.description,
                          }
                        : a
                    ),
                  }));
                  setEditingAbility(null);
                }}
                className="rounded bg-purple-600 px-5 py-2 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-50"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Configurações da Ficha */}
      {showSettingsModal && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowSettingsModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-[#18181c] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">
                Configurações da Ficha
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                className="rounded p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <label className="mb-1 block font-bold uppercase text-zinc-400">
                  Foto do Personagem (Upload ou URL)
                </label>
                <div className="space-y-2">
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-purple-500/60 bg-purple-600/15 px-3 py-2 font-bold text-purple-200 transition hover:bg-purple-600/25">
                    <ImagePlus className="h-4 w-4" />
                    Subir imagem do computador
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await compressImageToDataUrl(file);
                          updateSheet((p) => ({ ...p, avatarUrl: dataUrl }));
                        } catch {
                          // ignora erro de leitura
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <input
                    type="url"
                    value={
                      localSheet.avatarUrl.startsWith('data:')
                        ? ''
                        : localSheet.avatarUrl
                    }
                    onChange={(e) =>
                      updateSheet((p) => ({ ...p, avatarUrl: e.target.value }))
                    }
                    placeholder="Ou cole a URL (https://...)"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
                  <div>
                    <div className="font-bold text-white">
                      Usar PD no lugar de Sanidade + PE
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Substitui as barras de PE e Sanidade por Pontos de Determinação (PD).
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(
                      localSheet.useDetermination ?? localSheet.useHorrorRules
                    )}
                    onChange={(e) =>
                      updateSheet((p) =>
                        applyAutomaticProgression({
                          ...p,
                          useDetermination: e.target.checked,
                        })
                      )
                    }
                    className="h-4 w-4 shrink-0 accent-purple-500"
                  />
                </label>

                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
                  <div>
                    <div className="font-bold text-white">
                      Usar Nível e NEX separados
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Exibe o campo de Nível separado do percentual de NEX na ficha.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(
                      localSheet.separateLevelAndNex ?? localSheet.useHorrorRules
                    )}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      updateSheet((p) => {
                        if (p.className === 'Sobrevivente') {
                          return applyAutomaticProgression({
                            ...p,
                            separateLevelAndNex: checked,
                          });
                        }
                        if (checked) {
                          // NEX -> Nível paralelo (mantendo o NEX atual livre para edição manual)
                          return applyAutomaticProgression({
                            ...p,
                            separateLevelAndNex: true,
                            level: nexToLevel(p.nex),
                          });
                        }
                        // Nível -> NEX paralelo (ex: Nível 10 -> NEX 50%, Nível 20 -> NEX 99%)
                        return applyAutomaticProgression({
                          ...p,
                          separateLevelAndNex: false,
                          nex: levelToNex(p.level),
                        });
                      });
                    }}
                    className="h-4 w-4 shrink-0 accent-purple-500"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase text-zinc-400">
                    Mod. DT Rituais
                  </label>
                  <input
                    type="number"
                    value={localSheet.ritualDTMod}
                    onChange={(e) =>
                      updateSheet((p) => ({
                        ...p,
                        ritualDTMod: Number(e.target.value) || 0,
                      }))
                    }
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold uppercase text-zinc-400">
                    Mod. Carga Máx.
                  </label>
                  <input
                    type="number"
                    value={localSheet.loadMod}
                    onChange={(e) =>
                      updateSheet((p) => ({
                        ...p,
                        loadMod: Number(e.target.value) || 0,
                      }))
                    }
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setShowSettingsModal(false)}
                  className="rounded-lg bg-purple-600 px-4 py-2 font-bold text-white hover:bg-purple-500"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
