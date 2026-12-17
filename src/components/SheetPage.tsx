import {
  AlertTriangle,
  ArrowDownAZ,
  ArrowLeft,
  ArrowUpZA,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronUp,
  Cpu,
  Dices,
  Filter,
  ImagePlus,
  Search,
  Settings,
  Share2,
  Shield,
  Trash2,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  CLASSES,
  EQUIPAMENTOS,
  ORIGENS,
  RANK_PRESETS,
  type CatalogAbility,
  type CatalogEquipment,
  type CatalogModOrCurse,
  type CatalogRitual,
} from '../data/catalog';
import type {
  ActiveSheetEffect,
  AgentAbility,
  AgentAttack,
  AgentInventoryItem,
  AgentRank,
  AgentRitual,
  AgentSheet,
  AppliedItemMod,
  AttributeKey,
  CreditLimit,
  RollToastEntry,
  TrainingDegree,
} from '../types';
import {
  getActivatableAbilitySpec,
  getActivatableRitualSpec,
  sumActiveEffects,
  type ActivatableSpec,
  type ActivatableTier,
} from '../utils/activeEffects';
import { CONDITIONS, computeConditionEffects } from '../utils/conditions';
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
  abbreviateElement,
  EquipmentCatalogModal,
  ItemModificationsModal,
  RitualCatalogModal,
  SourceBadge,
  splitRitualEnhancement,
} from './CatalogModals';

type RightTab = 'combate' | 'habilidades' | 'rituais' | 'inventario' | 'descricao';
type MobileTab =
  | 'informacoes'
  | 'atributos'
  | 'pericias'
  | 'combate'
  | 'inventario'
  | 'habilidades'
  | 'rituais';

const MOBILE_TABS: Array<{ id: MobileTab; label: string }> = [
  { id: 'informacoes', label: 'Informações' },
  { id: 'atributos', label: 'Atributos' },
  { id: 'pericias', label: 'Perícias' },
  { id: 'combate', label: 'Combate' },
  { id: 'inventario', label: 'Inventário' },
  { id: 'habilidades', label: 'Habilidades' },
  { id: 'rituais', label: 'Rituais' },
];

const DESCRIPTION_SECTIONS = [
  ['notes', 'Anotações', 'Anotações pessoais do agente...'],
  ['appearance', 'Aparência', 'Nome, gênero, idade, descrição física...'],
  ['personality', 'Personalidade', 'Traços marcantes, opiniões, ideais...'],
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
] as const;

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

const ITEM_CATEGORY_ORDER: AgentInventoryItem['category'][] = [
  '0',
  'I',
  'II',
  'III',
  'IV',
];

const DAMAGE_TYPE_LABELS: Record<string, string> = {
  B: 'Balístico',
  C: 'Corte',
  I: 'Impacto',
  P: 'Perfuração',
};

const DAMAGE_TYPE_OPTIONS = [
  'Balístico',
  'Conhecimento',
  'Corte',
  'Eletricidade',
  'Energia',
  'Fogo',
  'Frio',
  'Impacto',
  'Medo',
  'Mental',
  'Morte',
  'Perfuração',
  'Químico',
  'Sangue',
];

interface CombatManeuver {
  id: string;
  name: string;
  skillId: 'luta' | 'enganacao';
  summary: string;
  source: string;
  description: string;
}

const COMBAT_MANEUVERS: CombatManeuver[] = [
  {
    id: 'agarrar',
    name: 'Agarrar',
    skillId: 'luta',
    summary: 'Teste oposto de Luta · Apenas desarmado',
    source: 'OPp95',
    description:
      'Você usa uma mão para segurar um ser (por seu braço, sua roupa etc.). Um ser agarrado fica desprevenido e imóvel, sofre -1d20 nos testes de ataque e só pode atacar com armas leves. Ele pode se soltar com uma ação padrão, vencendo um teste de manobra oposto. Enquanto agarra um ser, você fica com uma mão ocupada e move-se metade do deslocamento normal (arrastando o ser). Você pode soltá-lo com uma ação livre e pode atacá-lo com sua mão livre ou substituir um ataque por um teste de manobra para causar dano de impacto igual a um ataque desarmado.\nSó é possível agarrar com um ataque desarmado. Ataques à distância contra um alvo envolvido em agarrar têm 50% de chance de atingir o alvo errado.',
  },
  {
    id: 'derrubar',
    name: 'Derrubar',
    skillId: 'luta',
    summary: 'Teste oposto de Luta · Deixa o alvo caído',
    source: 'OPp95',
    description:
      'Você deixa o alvo caído. Esta queda normalmente não causa dano. Se você vencer o teste oposto por 5 pontos ou mais, derruba o oponente com tanta força que também o empurra um quadrado (1,5m) em uma direção à sua escolha. Se isso o jogar além de um parapeito ou precipício, ele pode fazer um teste de Reflexos (DT 20) para se agarrar numa beirada.',
  },
  {
    id: 'desarmar',
    name: 'Desarmar',
    skillId: 'luta',
    summary: 'Teste oposto de Luta · Derruba um item segurado',
    source: 'OPp95',
    description:
      'Você derruba um item que o ser esteja segurando. Normalmente o item cai no mesmo lugar em que o alvo está (a menos que o alvo esteja voando, sobre uma ponte etc.). Se você vencer o teste oposto por 5 pontos ou mais, derruba o item com tanta força que também o empurra um quadrado (1,5m) em uma direção à sua escolha.',
  },
  {
    id: 'empurrar',
    name: 'Empurrar',
    skillId: 'luta',
    summary: 'Teste oposto de Luta · Empurra 1,5m (+1,5m/5 pts)',
    source: 'OPp95',
    description:
      'Você empurra o ser 1,5m. Para cada 5 pontos de diferença entre os testes, você empurra o alvo mais 1,5m. Você pode gastar uma ação de movimento para avançar junto com o ser (até o limite do seu deslocamento).',
  },
  {
    id: 'quebrar',
    name: 'Quebrar',
    skillId: 'luta',
    summary: 'Teste oposto de Luta · Atinge item segurado',
    source: 'OPp95',
    description:
      'Você atinge um item que o ser esteja segurando. Se vencer o teste de manobra oposto, causa o dano do seu ataque diretamente ao objeto (aplicando a RD e PV do objeto conforme a regra de Quebrando Objetos).',
  },
  {
    id: 'atropelar',
    name: 'Atropelar',
    skillId: 'luta',
    summary: 'Ação padrão em movimento (ou livre em investida)',
    source: 'OPp95',
    description:
      'Você usa uma ação padrão durante um movimento para avançar pelo espaço ocupado por um ser. O ser pode lhe dar passagem ou resistir. Se der passagem, você avança pelo espaço dele sem teste. Se resistir, faça um teste de manobra oposto: se você vencer, deixa o ser caído e continua seu avanço; se o alvo vencer, continua de pé e impede seu avanço. Atropelar é uma ação livre se tentada durante uma investida.',
  },
  {
    id: 'fintar',
    name: 'Fintar',
    skillId: 'enganacao',
    summary: 'Enganação oposto a Reflexos · Alcance curto',
    source: 'OPp96',
    description:
      'Faça um teste de Enganação oposto ao teste de Reflexos de um ser em alcance curto. Se você passar, ele fica desprevenido contra seu próximo ataque, mas apenas até o fim de seu próximo turno.',
  },
];

function bumpItemCategory(
  cat: AgentInventoryItem['category'],
  delta: number
): AgentInventoryItem['category'] {
  const idx = ITEM_CATEGORY_ORDER.indexOf(cat);
  const safeIdx = idx === -1 ? 0 : idx;
  const next = Math.max(0, Math.min(ITEM_CATEGORY_ORDER.length - 1, safeIdx + delta));
  return ITEM_CATEGORY_ORDER[next];
}

function formatDamageType(dt?: string): string {
  if (!dt) return '';
  return DAMAGE_TYPE_LABELS[dt.trim().toUpperCase()] ?? dt;
}

function formatItemSubtitle(it: AgentInventoryItem): string {
  const parts: string[] = [];
  if (it.proficiency) {
    const p = it.proficiency.trim();
    if (p === 'Simples') parts.push('Armas Simples');
    else if (p === 'Tática') parts.push('Armas Táticas');
    else if (p === 'Pesada') parts.push('Armas Pesadas');
    else parts.push(p);
  }
  if (it.grip) {
    parts.push(it.grip.replace(/–/g, '-'));
  }
  return parts.join(' - ');
}

function getActiveItemMods(it: AgentInventoryItem): AppliedItemMod[] {
  return (it.appliedMods ?? []).filter((m) => m.active !== false);
}

function getEffectiveItemSpaces(it: AgentInventoryItem): number {
  return it.spaces;
}

function adjustDamageDice(formula: string, deltaDice: number): string {
  const clean = (formula || '').trim();
  if (!clean || deltaDice === 0) return clean;
  return clean.replace(/^(\d+)d(\d+)/i, (_, n, d) => {
    const next = Math.max(1, Number(n) + deltaDice);
    return `${next}d${d}`;
  });
}

function adjustDamageFlat(formula: string, deltaFlat: number): string {
  const clean = (formula || '').trim();
  if (!clean || deltaFlat === 0) return clean;
  const match = clean.match(/^(.*?)([+-]\s*\d+)$/);
  if (match) {
    const base = match[1].trim();
    const current = parseInt(match[2].replace(/\s+/g, ''), 10);
    const next = current + deltaFlat;
    if (next === 0) return base;
    return next > 0 ? `${base}+${next}` : `${base}${next}`;
  }
  return deltaFlat > 0 ? `${clean}+${deltaFlat}` : `${clean}${deltaFlat}`;
}

function applyModEffectToItem(
  item: AgentInventoryItem,
  mod: AppliedItemMod
): { item: AgentInventoryItem; appliedDelta?: number } {
  const lower = mod.name.trim().toLowerCase();
  const next = { ...item };

  if (lower.includes('perigosa') || lower.includes('mira laser')) {
    const prevThresh = next.critThreshold ?? parseCriticalInfo(next.critical).threat;
    const mult = next.critMultiplier ?? parseCriticalInfo(next.critical).mult;
    const nextThresh = Math.max(1, prevThresh - 2);
    const delta = prevThresh - nextThresh;
    next.critThreshold = nextThresh;
    next.critMultiplier = mult;
    next.critical = `${nextThresh}/x${mult}`;
    return { item: next, appliedDelta: delta };
  }

  if (lower.includes('predadora')) {
    const prevThresh = next.critThreshold ?? parseCriticalInfo(next.critical).threat;
    const mult = next.critMultiplier ?? parseCriticalInfo(next.critical).mult;
    const margin = Math.max(1, 21 - prevThresh);
    const nextThresh = Math.max(1, prevThresh - margin);
    const delta = prevThresh - nextThresh;
    next.critThreshold = nextThresh;
    next.critMultiplier = mult;
    next.critical = `${nextThresh}/x${mult}`;
    return { item: next, appliedDelta: delta };
  }

  if (lower.includes('calibre grosso')) {
    if (next.damage) next.damage = adjustDamageDice(next.damage, 1);
    if (next.secondaryDamage) {
      next.secondaryDamage = adjustDamageDice(next.secondaryDamage, 1);
    }
    return { item: next, appliedDelta: 1 };
  }

  if (lower.includes('cruel')) {
    if (next.damage) next.damage = adjustDamageFlat(next.damage, 2);
    if (next.secondaryDamage) {
      next.secondaryDamage = adjustDamageFlat(next.secondaryDamage, 2);
    }
    return { item: next, appliedDelta: 2 };
  }

  if (lower.startsWith('discret')) {
    const prevSpaces = next.spaces;
    const nextSpaces = prevSpaces > 0 ? Math.max(0, prevSpaces - 1) : prevSpaces;
    next.spaces = nextSpaces;
    return { item: next, appliedDelta: prevSpaces - nextSpaces };
  }

  if (lower.includes('reforçada') || lower.includes('reforcada')) {
    next.defenseBonus = (next.defenseBonus ?? 0) + 2;
    next.spaces = next.spaces + 1;
    return { item: next, appliedDelta: 2 };
  }

  if (
    lower.includes('cinética') ||
    lower.includes('cinetica') ||
    lower.includes('letárgica') ||
    lower.includes('letargica') ||
    lower.includes('repulsora')
  ) {
    next.defenseBonus = (next.defenseBonus ?? 0) + 2;
    return { item: next, appliedDelta: 2 };
  }

  if (lower === 'defesa') {
    next.defenseBonus = (next.defenseBonus ?? 0) + 5;
    return { item: next, appliedDelta: 5 };
  }

  if (lower.includes('aprimorad')) {
    const prevVal = next.skillBonusValue ?? 2;
    const nextVal = Math.max(5, prevVal);
    const delta = nextVal - prevVal;
    next.skillBonusValue = nextVal;
    return { item: next, appliedDelta: delta || 3 };
  }

  if (lower.includes('função adicional') || lower.includes('funcao adicional')) {
    if (next.secondarySkillBonusValue === undefined) {
      next.secondarySkillBonusValue = 2;
    }
    return { item: next, appliedDelta: 2 };
  }

  return { item: next };
}

function revertModEffectFromItem(
  item: AgentInventoryItem,
  mod: AppliedItemMod
): AgentInventoryItem {
  const lower = mod.name.trim().toLowerCase();
  const next = { ...item };
  const delta = mod.appliedDelta;

  if (
    lower.includes('perigosa') ||
    lower.includes('mira laser') ||
    lower.includes('predadora')
  ) {
    const step = delta ?? 2;
    const prevThresh = next.critThreshold ?? parseCriticalInfo(next.critical).threat;
    const mult = next.critMultiplier ?? parseCriticalInfo(next.critical).mult;
    const nextThresh = Math.min(20, prevThresh + step);
    next.critThreshold = nextThresh;
    next.critMultiplier = mult;
    next.critical = `${nextThresh}/x${mult}`;
    return next;
  }

  if (lower.includes('calibre grosso')) {
    const step = delta ?? 1;
    if (next.damage) next.damage = adjustDamageDice(next.damage, -step);
    if (next.secondaryDamage) {
      next.secondaryDamage = adjustDamageDice(next.secondaryDamage, -step);
    }
    return next;
  }

  if (lower.includes('cruel')) {
    const step = delta ?? 2;
    if (next.damage) next.damage = adjustDamageFlat(next.damage, -step);
    if (next.secondaryDamage) {
      next.secondaryDamage = adjustDamageFlat(next.secondaryDamage, -step);
    }
    return next;
  }

  if (lower.startsWith('discret')) {
    next.spaces = next.spaces + (delta ?? 1);
    return next;
  }

  if (lower.includes('reforçada') || lower.includes('reforcada')) {
    next.defenseBonus = Math.max(0, (next.defenseBonus ?? 0) - (delta ?? 2));
    next.spaces = Math.max(0, next.spaces - 1);
    return next;
  }

  if (
    lower.includes('cinética') ||
    lower.includes('cinetica') ||
    lower.includes('letárgica') ||
    lower.includes('letargica') ||
    lower.includes('repulsora')
  ) {
    next.defenseBonus = Math.max(0, (next.defenseBonus ?? 0) - (delta ?? 2));
    return next;
  }

  if (lower === 'defesa') {
    next.defenseBonus = Math.max(0, (next.defenseBonus ?? 0) - (delta ?? 5));
    return next;
  }

  if (lower.includes('aprimorad')) {
    const step = delta ?? 3;
    next.skillBonusValue = Math.max(0, (next.skillBonusValue ?? 5) - step);
    return next;
  }

  if (lower.includes('função adicional') || lower.includes('funcao adicional')) {
    next.secondarySkillBonusValue = undefined;
    next.secondarySkillBonusTarget = undefined;
    return next;
  }

  return next;
}

interface ExtraDamageEntry {
  formula: string;
  type: string;
  multiplyOnCrit: boolean;
  source: string;
}

function itemSupportsSkillBonus(it: AgentInventoryItem): boolean {
  const lower = it.name.toLowerCase();
  if (
    lower.includes('vestimenta') ||
    lower.includes('utensílio') ||
    lower.includes('utensilio') ||
    lower.includes('kit de per')
  ) {
    return true;
  }
  if (it.skillBonusTarget || (it.skillBonusValue ?? 0) > 0) return true;
  if (
    it.type === 'Geral' ||
    it.type === 'Item Paranormal' ||
    it.type === 'Item Amaldiçoado'
  ) {
    return true;
  }
  return (it.appliedMods ?? []).some((m) => {
    const ml = m.name.toLowerCase();
    return (
      ml.includes('aprimorad') ||
      ml.includes('função adicional') ||
      ml.includes('funcao adicional') ||
      ml.includes('instrumental')
    );
  });
}

function parseCriticalInfo(
  critStr?: string,
  threatBonus = 0,
  explicitThreshold?: number,
  explicitMultiplier?: number
): {
  threat: number;
  mult: number;
  display: string;
} {
  let threat = 20;
  let mult = 2;

  if (
    typeof explicitThreshold === 'number' &&
    Number.isFinite(explicitThreshold) &&
    explicitThreshold >= 1
  ) {
    threat = Math.trunc(explicitThreshold);
    mult =
      typeof explicitMultiplier === 'number' &&
      Number.isFinite(explicitMultiplier) &&
      explicitMultiplier >= 2
        ? Math.trunc(explicitMultiplier)
        : 2;
  } else {
    const raw = (critStr || '20/x2').trim();
    const fullMatch = raw.match(/^(\d+)\s*\/\s*[x×](\d+)$/i);
    const threatOnlyMatch = raw.match(/^(\d+)$/);
    const multOnlyMatch = raw.match(/^[x×](\d+)$/i);

    if (fullMatch) {
      threat = Number(fullMatch[1]);
      mult = Number(fullMatch[2]);
    } else if (threatOnlyMatch) {
      threat = Number(threatOnlyMatch[1]);
    } else if (multOnlyMatch) {
      mult = Number(multOnlyMatch[1]);
    }

    if (
      typeof explicitMultiplier === 'number' &&
      Number.isFinite(explicitMultiplier) &&
      explicitMultiplier >= 2
    ) {
      mult = Math.trunc(explicitMultiplier);
    }
  }

  const effThreat = Math.max(1, threat - threatBonus);
  const display =
    effThreat === 20 && mult > 2 ? `x${mult}` : `${effThreat}/x${mult}`;

  return { threat: effThreat, mult, display };
}

function buildCriticalDamageFormula(formula: string, mult: number): string {
  const clean = formula.trim();
  if (!clean) return '';
  return clean.replace(/^(\d+)d(\d+)/i, (_, n, d) => `${Number(n) * mult}d${d}`);
}

function computeWeaponCombatStats(it: AgentInventoryItem) {
  const activeMods = getActiveItemMods(it);
  let attackBonus = 0;
  const extraDamages: ExtraDamageEntry[] = [];

  for (const mod of activeMods) {
    const lower = mod.name.toLowerCase();
    if (lower.includes('certeira') || lower.includes('alongada')) {
      attackBonus += 2;
    }
    if (lower.includes('lancinante')) {
      extraDamages.push({
        formula: '1d8',
        type: 'Sangue',
        multiplyOnCrit: true,
        source: mod.name,
      });
    }
    if (lower.includes('erosiva')) {
      extraDamages.push({
        formula: '1d8',
        type: 'Morte',
        multiplyOnCrit: false,
        source: mod.name,
      });
    }
  }

  const gripLower = (it.grip || '').toLowerCase();
  const isRanged =
    gripLower.includes('fogo') ||
    gripLower.includes('disparo') ||
    gripLower.includes('arremesso') ||
    (Boolean(it.range) && !gripLower.includes('corpo a corpo'));

  const skillId = isRanged ? 'pontaria' : 'luta';
  const effectiveDamage = (it.damage || '1d4').trim();
  const effectiveSecondary = (it.secondaryDamage || '').trim();
  const crit = parseCriticalInfo(
    it.critical,
    0,
    it.critThreshold,
    it.critMultiplier
  );

  // Fórmula de dano total (base + extras de maldições)
  const extraDamageRollSuffix = extraDamages
    .map((e) => `+${e.formula}`)
    .join('');
  const totalDamageFormula = `${effectiveDamage}${extraDamageRollSuffix}`;
  const totalSecondaryFormula = effectiveSecondary
    ? `${effectiveSecondary}${extraDamageRollSuffix}`
    : '';

  // Fórmula de dano crítico (multiplica dados base + extras que multiplicam no crítico, ex: Lancinante)
  const critBase = buildCriticalDamageFormula(effectiveDamage, crit.mult);
  const critExtraSuffix = extraDamages
    .map((e) =>
      e.multiplyOnCrit
        ? `+${buildCriticalDamageFormula(e.formula, crit.mult)}`
        : `+${e.formula}`
    )
    .join('');
  const critDamage = `${critBase}${critExtraSuffix}`;

  return {
    skillId,
    attackBonus,
    effectiveDamage,
    effectiveSecondary,
    extraDamages,
    totalDamageFormula,
    totalSecondaryFormula,
    crit,
    critDamage,
  };
}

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
  const [mobileTab, setMobileTab] = useState<MobileTab>('informacoes');
  const [ritualLimitsOpen, setRitualLimitsOpen] = useState(false);
  const [inventoryLimitsOpen, setInventoryLimitsOpen] = useState(false);
  const [openDescFields, setOpenDescFields] = useState<Record<string, boolean>>({});
  const [rollToast, setRollToast] = useState<RollToastEntry | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [editingAbility, setEditingAbility] = useState<AgentAbility | null>(null);
  const [editingItem, setEditingItem] = useState<AgentInventoryItem | null>(null);
  const [editingAttack, setEditingAttack] = useState<AgentAttack | null>(null);
  const [editingRitual, setEditingRitual] = useState<AgentRitual | null>(null);
  const [showModCatalog, setShowModCatalog] = useState(false);

  // Filters & sorting
  const [attackFilter, setAttackFilter] = useState('');
  const [freeRollInput, setFreeRollInput] = useState('');
  const [abilityFilter, setAbilityFilter] = useState('');
  const [abilityFilterOpen, setAbilityFilterOpen] = useState(false);
  const [abilityCatFilter, setAbilityCatFilter] = useState<
    '' | 'origem' | 'paranormal' | 'trilha' | 'classe_geral'
  >('');
  const [abilitySort, setAbilitySort] = useState<'none' | 'asc' | 'desc'>('none');

  const [ritualFilter, setRitualFilter] = useState('');
  const [ritualFilterOpen, setRitualFilterOpen] = useState(false);
  const [ritualElemFilter, setRitualElemFilter] = useState('');
  const [ritualCircleFilter, setRitualCircleFilter] = useState<number>(0);
  const [ritualSort, setRitualSort] = useState<'none' | 'asc' | 'desc'>('none');

  const [itemFilter, setItemFilter] = useState('');
  const [itemFilterOpen, setItemFilterOpen] = useState(false);
  const [itemTypeFilter, setItemTypeFilter] = useState('');
  const [itemSort, setItemSort] = useState<'none' | 'asc' | 'desc'>('none');

  const [skillFilter, setSkillFilter] = useState('');
  const [skillFilterOpen, setSkillFilterOpen] = useState(false);
  const [skillAttrFilter, setSkillAttrFilter] = useState<'' | AttributeKey>('');
  const [skillTrainedOnly, setSkillTrainedOnly] = useState(false);
  const [editingItemAsWeapon, setEditingItemAsWeapon] = useState(false);

  // Expanded accordions
  const [expandedAttackId, setExpandedAttackId] = useState<string | null>(null);
  const [expandedAbilityId, setExpandedAbilityId] = useState<string | null>(null);
  const [expandedRitualId, setExpandedRitualId] = useState<string | null>(null);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [maneuversOpen, setManeuversOpen] = useState(false);
  const [expandedManeuverId, setExpandedManeuverId] = useState<string | null>(null);

  // Modals
  const [showRitualCatalog, setShowRitualCatalog] = useState(false);
  const [showAbilityCatalog, setShowAbilityCatalog] = useState(false);
  const [showEquipCatalog, setShowEquipCatalog] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showSpecialTrainingModal, setShowSpecialTrainingModal] = useState(false);
  const [showConditionsModal, setShowConditionsModal] = useState(false);
  const [conditionSearch, setConditionSearch] = useState('');
  const [expandedConditionId, setExpandedConditionId] = useState<string | null>(null);
  const [activatingSpec, setActivatingSpec] = useState<ActivatableSpec | null>(null);
  const [selectedTierId, setSelectedTierId] = useState<string>('');
  const [selectedTargetWeaponId, setSelectedTargetWeaponId] =
    useState<string>('unarmed-default');
  const [selectedEffectElement, setSelectedEffectElement] =
    useState<string>('Conhecimento');
  const [peWarning, setPeWarning] = useState<string | null>(null);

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

  // Valores derivados + automação passiva + itens equipados + condições + efeitos em cena
  const ruleFlags = getRuleFlags(localSheet);
  const passives = useMemo(
    () => sumActivePassiveBonuses(localSheet),
    [localSheet]
  );
  const conditionImpact = useMemo(
    () => computeConditionEffects(localSheet.conditions ?? []),
    [localSheet.conditions]
  );
  const activeEffectsSummary = useMemo(
    () => sumActiveEffects(localSheet.activeEffects ?? []),
    [localSheet.activeEffects]
  );

  const rollSheetTest = (
    label: string,
    attrKey: AttributeKey,
    bonus: number,
    opts?: { skillId?: string; isAttack?: boolean; isMelee?: boolean }
  ) => {
    const cond = conditionImpact.getTestDiceMod(attrKey, opts);
    let diceDelta = cond.diceDelta;
    const tags = [...cond.reasons];

    if (
      activeEffectsSummary.sensoryDiceBonus > 0 &&
      opts?.skillId &&
      ['investigacao', 'luta', 'percepcao', 'pontaria'].includes(opts.skillId)
    ) {
      diceDelta += activeEffectsSummary.sensoryDiceBonus;
      tags.push(`Fort. Sensorial (+${activeEffectsSummary.sensoryDiceBonus}d20)`);
    }

    const effectiveAttr = localSheet.attributes[attrKey] + diceDelta;
    const fullLabel =
      tags.length > 0 ? `${label} [${tags.join(', ')}]` : label;
    showRoll(rollOrdemTest(fullLabel, effectiveAttr, bonus));
  };

  const combatTargetWeapons = useMemo(() => {
    const list: Array<{ id: string; label: string }> = [
      { id: 'unarmed-default', label: 'Ataque Desarmado' },
    ];
    for (const eff of activeEffectsSummary.grantedWeapons) {
      if (eff.grantedWeapon) {
        list.push({
          id: eff.id,
          label: `${eff.grantedWeapon.name} (Efeito ativo)`,
        });
      }
    }
    for (const it of localSheet.inventory) {
      if (
        it.equipped &&
        (it.type === 'Arma' ||
          ((it.type === 'Item Amaldiçoado' || it.type === 'Item Paranormal') &&
            Boolean(it.damage)))
      ) {
        list.push({ id: it.id, label: it.name });
      }
    }
    return list;
  }, [activeEffectsSummary.grantedWeapons, localSheet.inventory]);

  const executeActivateEffect = (
    spec: ActivatableSpec,
    tier: ActivatableTier,
    targetWeaponId?: string,
    chosenElement?: string
  ) => {
    const baseCost = tier.peCost;
    const totalCost =
      baseCost > 0 ? baseCost + conditionImpact.peCostIncrease : 0;
    const barKey = ruleFlags.useDetermination ? 'pd' : 'pe';
    const barLabel = ruleFlags.useDetermination ? 'PD' : 'PE';
    const currentPool = localSheet[barKey].current;

    if (totalCost > 0 && currentPool < totalCost) {
      setPeWarning(
        `${barLabel} insuficiente (${currentPool}/${totalCost}) para ${spec.sourceName} — barra zerada!`
      );
      window.setTimeout(() => setPeWarning(null), 5000);
    }

    const newEffect: ActiveSheetEffect = {
      ...spec.buildEffect({ tier, targetWeaponId, chosenElement }),
      peCost: totalCost,
    };

    updateSheet((prev) => {
      const prevEffects = prev.activeEffects ?? [];
      const filtered = prevEffects.filter(
        (e) =>
          !(
            e.sourceId === spec.sourceId &&
            (e.targetWeaponId ?? '') === (targetWeaponId ?? '')
          )
      );
      return {
        ...prev,
        [barKey]: {
          ...prev[barKey],
          current: Math.max(0, prev[barKey].current - totalCost),
        },
        activeEffects: [...filtered, newEffect],
      };
    });
    setActivatingSpec(null);
  };

  const openActivationFlow = (spec: ActivatableSpec) => {
    // Ativação direta em 1 clique se houver apenas 1 tier e não precisar de alvo/elemento
    if (
      spec.tiers.length === 1 &&
      !spec.requiresWeaponTarget &&
      !spec.requiresElementChoice
    ) {
      executeActivateEffect(spec, spec.tiers[0]);
      return;
    }
    setActivatingSpec(spec);
    setSelectedTierId(spec.tiers[0]?.id ?? '');
    setSelectedTargetWeaponId(
      combatTargetWeapons[1]?.id ?? combatTargetWeapons[0]?.id ?? 'unarmed-default'
    );
    setSelectedEffectElement(
      spec.element && spec.element !== 'Varia' ? spec.element : 'Conhecimento'
    );
  };

  const deactivateEffectById = (effectId: string) => {
    updateSheet((prev) => ({
      ...prev,
      activeEffects: (prev.activeEffects ?? []).filter(
        (e) => e.id !== effectId && e.targetWeaponId !== effectId
      ),
    }));
  };

  const deactivateEffectsBySource = (sourceId: string) => {
    updateSheet((prev) => {
      const removedIds = new Set(
        (prev.activeEffects ?? [])
          .filter((e) => e.sourceId === sourceId)
          .map((e) => e.id)
      );
      return {
        ...prev,
        activeEffects: (prev.activeEffects ?? []).filter(
          (e) =>
            e.sourceId !== sourceId &&
            (!e.targetWeaponId || !removedIds.has(e.targetWeaponId))
        ),
      };
    });
  };

  const toggleCondition = (condId: string) => {
    updateSheet((prev) => {
      const cur = prev.conditions ?? [];
      const exists = cur.includes(condId);
      return {
        ...prev,
        conditions: exists
          ? cur.filter((id) => id !== condId)
          : [...cur, condId],
      };
    });
  };

  const getRitualCastCost = (
    rit: AgentRitual,
    tier: 'normal' | 'discente' | 'verdadeiro'
  ): number => {
    const baseByCircle: Record<number, number> = { 1: 1, 2: 3, 3: 6, 4: 10 };
    const base = baseByCircle[rit.circle] ?? 1;
    let extra = 0;
    if (tier === 'discente') {
      if (typeof rit.discenteCost === 'number' && Number.isFinite(rit.discenteCost)) {
        extra = rit.discenteCost;
      } else {
        const m = (rit.discente || '').match(/\+(\d+)\s*P[ED]/i);
        extra = m ? parseInt(m[1], 10) : 2;
      }
    } else if (tier === 'verdadeiro') {
      if (typeof rit.verdadeiroCost === 'number' && Number.isFinite(rit.verdadeiroCost)) {
        extra = rit.verdadeiroCost;
      } else {
        const m = (rit.verdadeiro || '').match(/\+(\d+)\s*P[ED]/i);
        extra = m ? parseInt(m[1], 10) : 5;
      }
    }
    return base + extra + conditionImpact.peCostIncrease;
  };

  const handleRollRitual = (
    rit: AgentRitual,
    tier: 'normal' | 'discente' | 'verdadeiro',
    formula: string
  ) => {
    const tierLabel =
      tier === 'normal'
        ? 'Normal'
        : tier === 'discente'
          ? 'Discente'
          : 'Verdadeiro';
    const cost = getRitualCastCost(rit, tier);
    const barKey = ruleFlags.useDetermination ? 'pd' : 'pe';
    const barLabel = ruleFlags.useDetermination ? 'PD' : 'PE';

    if (localSheet.autoConsumeRitualPe && !readOnly) {
      const currentPool = localSheet[barKey].current;
      if (currentPool < cost) {
        setPeWarning(
          `${barLabel} insuficiente (${currentPool}/${cost}) para ${rit.name} (${tierLabel}) — barra zerada!`
        );
        window.setTimeout(() => setPeWarning(null), 5000);
      }
      updateSheet((prev) => ({
        ...prev,
        [barKey]: {
          ...prev[barKey],
          current: Math.max(0, prev[barKey].current - cost),
        },
      }));
    }

    const label = localSheet.autoConsumeRitualPe
      ? `${rit.name} (${tierLabel} · -${cost} ${barLabel})`
      : `${rit.name} (${tierLabel})`;
    showRoll(rollDiceFormula(label, formula));
  };

  const getItemDefenseBonus = (it: AgentInventoryItem): number => {
    if (typeof it.defenseBonus === 'number' && it.defenseBonus > 0) {
      return it.defenseBonus;
    }
    const lower = it.name.trim().toLowerCase();
    const match = EQUIPAMENTOS.find((e) => e.name.toLowerCase() === lower);
    if (match?.defenseBonus) return match.defenseBonus;
    if (lower.includes('proteção pesada') || lower.includes('protecao pesada')) {
      return 10;
    }
    if (lower.includes('proteção leve') || lower.includes('protecao leve')) {
      return 5;
    }
    if (lower.includes('escudo')) return 2;
    return 0;
  };

  const equippedItemBonuses = useMemo(() => {
    const skillBonuses: Record<string, { total: number; sources: string[] }> = {};
    let ritualDTBonus = 0;

    const addSkill = (skillId: string | undefined, value: number, label: string) => {
      if (!skillId || !value) return;
      if (!skillBonuses[skillId]) {
        skillBonuses[skillId] = { total: 0, sources: [] };
      }
      skillBonuses[skillId].total += value;
      skillBonuses[skillId].sources.push(`${label} (${value > 0 ? `+${value}` : value})`);
    };

    for (const it of localSheet.inventory) {
      if (!it.equipped) continue;
      if (it.skillBonusTarget && it.skillBonusValue) {
        addSkill(it.skillBonusTarget, it.skillBonusValue, it.name);
      }
      if (it.secondarySkillBonusTarget && it.secondarySkillBonusValue) {
        addSkill(
          it.secondarySkillBonusTarget,
          it.secondarySkillBonusValue,
          `${it.name} (Função Adicional)`
        );
      }
      for (const mod of getActiveItemMods(it)) {
        const ml = mod.name.toLowerCase();
        if (ml.includes('sombria')) {
          addSkill('furtividade', 5, `${it.name} · Sombria`);
        }
        if (ml.includes('lépida') || ml.includes('lepida')) {
          addSkill('atletismo', 10, `${it.name} · Lépida`);
        }
        if (ml.includes('potência') || ml.includes('potencia')) {
          ritualDTBonus += 1;
        }
      }
    }

    return { skillBonuses, ritualDTBonus };
  }, [localSheet.inventory]);

  const equippedDefenseBonus = useMemo(
    () =>
      localSheet.inventory.reduce(
        (sum, it) => sum + (it.equipped ? getItemDefenseBonus(it) : 0),
        0
      ),
    [localSheet.inventory]
  );

  const totalEquipDefense = equippedDefenseBonus + localSheet.defenseEquip;
  const totalOtherDefense =
    localSheet.defenseOther +
    passives.defense +
    activeEffectsSummary.defenseBonus -
    conditionImpact.defensePenalty;

  const defenseTotal = Math.max(
    0,
    10 + localSheet.attributes.agi + totalEquipDefense + totalOtherDefense
  );

  const fortitudeSkill = localSheet.skills.find((s) => s.id === 'fortitude');
  const reflexosSkill = localSheet.skills.find((s) => s.id === 'reflexos');
  const blockTotal =
    (fortitudeSkill ? fortitudeSkill.training + fortitudeSkill.other : 0) +
    (equippedItemBonuses.skillBonuses['fortitude']?.total ?? 0);
  const dodgeTotal =
    defenseTotal +
    (reflexosSkill ? reflexosSkill.training + reflexosSkill.other : 0) +
    (equippedItemBonuses.skillBonuses['reflexos']?.total ?? 0);

  // DT de Rituais usa o limite base de PE/turno (sem bônus como Dedicação/Encarar a Morte)
  // + PRE + mod manual + bônus passivos de DT (ex: Graduado NEX 65% - Rituais Eficientes +5) + Maldição Potência
  const basePeForDT = Math.max(1, localSheet.pePerTurn - passives.pePerTurn);
  const ritualDT =
    10 +
    basePeForDT +
    localSheet.attributes.pre +
    localSheet.ritualDTMod +
    passives.ritualDT +
    equippedItemBonuses.ritualDTBonus;

  const ritualCapacity = useMemo(
    () => computeRitualCapacity(localSheet),
    [localSheet]
  );

  const currentLoad = useMemo(
    () =>
      localSheet.inventory.reduce(
        (sum, item) => sum + Math.max(0, getEffectiveItemSpaces(item)),
        0
      ),
    [localSheet.inventory]
  );
  const equippedLoadBonus = useMemo(
    () =>
      localSheet.inventory.reduce(
        (sum, item) =>
          sum + (item.equipped && item.spaces < 0 ? Math.abs(item.spaces) : 0),
        0
      ),
    [localSheet.inventory]
  );
  const maxLoad =
    Math.max(2, localSheet.attributes.for * 5) +
    localSheet.loadMod +
    passives.load +
    equippedLoadBonus;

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

  const openItemEditor = (it: AgentInventoryItem) => {
    const match = EQUIPAMENTOS.find(
      (e) => e.name.toLowerCase() === it.name.trim().toLowerCase()
    );
    const parsedCrit = parseCriticalInfo(
      it.critical ?? match?.critical,
      0,
      it.critThreshold,
      it.critMultiplier
    );
    const lower = it.name.toLowerCase();
    const defaultSkillBonus =
      it.skillBonusValue !== undefined
        ? it.skillBonusValue
        : lower.includes('vestimenta') ||
            lower.includes('utensílio') ||
            lower.includes('utensilio')
          ? 2
          : lower.includes('kit de per')
            ? 0
            : undefined;

    const hasWeaponFields =
      it.type === 'Arma' ||
      Boolean(it.damage || match?.damage || it.proficiency || match?.proficiency);
    setEditingItemAsWeapon(hasWeaponFields);
    setEditingItem({
      ...it,
      proficiency: it.proficiency || match?.proficiency,
      grip: it.grip || match?.grip,
      damage: it.damage || match?.damage,
      damageType: formatDamageType(it.damageType || match?.damageType) || undefined,
      defenseBonus: it.defenseBonus ?? match?.defenseBonus,
      skillBonusValue: defaultSkillBonus,
      critThreshold:
        hasWeaponFields ? parsedCrit.threat : it.critThreshold,
      critMultiplier:
        hasWeaponFields ? parsedCrit.mult : it.critMultiplier,
      appliedMods: [...(it.appliedMods ?? [])],
    });
  };

  const handleAddCatalogEquip = (eq: CatalogEquipment) => {
    const parsedCrit =
      eq.type === 'Arma' ? parseCriticalInfo(eq.critical) : null;
    const lower = eq.name.toLowerCase();
    const defaultSkillBonus =
      lower.includes('vestimenta') ||
      lower.includes('utensílio') ||
      lower.includes('utensilio')
        ? 2
        : lower.includes('kit de per')
          ? 0
          : undefined;

    const newItem: AgentInventoryItem = {
      id: crypto.randomUUID(),
      name: eq.name,
      type: eq.type,
      category: eq.category,
      spaces: eq.spaces,
      equipped: eq.type === 'Arma' || eq.type === 'Proteção' || eq.spaces < 0,
      proficiency: eq.proficiency,
      grip: eq.grip,
      damage: eq.damage,
      critical: eq.critical,
      critThreshold: parsedCrit?.threat,
      critMultiplier: parsedCrit?.mult,
      range: eq.range,
      damageType: formatDamageType(eq.damageType) || undefined,
      defenseBonus: eq.defenseBonus,
      skillBonusValue: defaultSkillBonus,
      description: eq.description,
      source: eq.source,
      appliedMods: [],
    };

    updateSheet((prev) => ({
      ...prev,
      inventory: [...prev.inventory, newItem],
    }));
    setShowEquipCatalog(false);
  };

  const handleAddBlankItem = () => {
    const item: AgentInventoryItem = {
      id: crypto.randomUUID(),
      name: '',
      type: 'Geral',
      category: '0',
      spaces: 1,
      equipped: false,
      description: '',
      appliedMods: [],
    };
    setEditingItemAsWeapon(false);
    setEditingItem(item);
  };

  const handleAddModToEditingItem = (
    mod: CatalogModOrCurse,
    kind: 'modificacao' | 'maldicao'
  ) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      const existing = prev.appliedMods ?? [];
      const hadMaldicao = existing.some((m) => m.kind === 'maldicao');
      const catDelta = kind === 'maldicao' ? (hadMaldicao ? 1 : 2) : 1;

      const baseApplied: AppliedItemMod = {
        id: crypto.randomUUID(),
        name: mod.name,
        kind,
        category: mod.category,
        element: mod.element,
        description: mod.description,
        source: mod.source,
        active: true,
      };
      const { item: updatedItem, appliedDelta } = applyModEffectToItem(
        prev,
        baseApplied
      );
      const applied: AppliedItemMod = {
        ...baseApplied,
        appliedDelta,
      };
      return {
        ...updatedItem,
        category: bumpItemCategory(updatedItem.category, catDelta),
        appliedMods: [...existing, applied],
      };
    });
    setShowModCatalog(false);
  };

  const handleRemoveModFromEditingItem = (modId: string) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      const existing = prev.appliedMods ?? [];
      const target = existing.find((m) => m.id === modId);
      if (!target) return prev;
      const remaining = existing.filter((m) => m.id !== modId);
      const stillHasMaldicao = remaining.some((m) => m.kind === 'maldicao');
      const catDelta =
        target.kind === 'maldicao' ? (stillHasMaldicao ? -1 : -2) : -1;
      const reverted =
        target.active !== false
          ? revertModEffectFromItem(prev, target)
          : prev;
      return {
        ...reverted,
        category: bumpItemCategory(reverted.category, catDelta),
        appliedMods: remaining,
      };
    });
  };

  const handleToggleModActiveOnEditingItem = (modId: string) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      const existing = prev.appliedMods ?? [];
      const target = existing.find((m) => m.id === modId);
      if (!target) return prev;
      const nextActive = target.active === false;
      if (nextActive) {
        const { item: updatedItem, appliedDelta } = applyModEffectToItem(
          prev,
          target
        );
        return {
          ...updatedItem,
          appliedMods: existing.map((m) =>
            m.id === modId ? { ...m, active: true, appliedDelta } : m
          ),
        };
      }
      const reverted = revertModEffectFromItem(prev, target);
      return {
        ...reverted,
        appliedMods: existing.map((m) =>
          m.id === modId ? { ...m, active: false } : m
        ),
      };
    });
  };

  const handleAddBlankAttack = () => {
    setEditingAttack({
      id: crypto.randomUUID(),
      name: '',
      skillId: 'luta',
      attackBonus: 0,
      damage: '1d8',
      critical: '20/x2',
      range: 'Corpo a corpo',
      damageType: 'Corte',
      notes: '',
    });
  };

  const handleAddBlankAbility = () => {
    setEditingAbility({
      id: crypto.randomUUID(),
      name: '',
      category: 'Personalizada',
      cost: '',
      description: '',
    });
  };

  const openRitualEditor = (rit: AgentRitual) => {
    const discMatch = (rit.discente || '').match(/\+(\d+)\s*P[ED]/i);
    const verdMatch = (rit.verdadeiro || '').match(/\+(\d+)\s*P[ED]/i);
    setEditingRitual({
      ...rit,
      discenteCost:
        rit.discenteCost ?? (discMatch ? parseInt(discMatch[1], 10) : undefined),
      verdadeiroCost:
        rit.verdadeiroCost ?? (verdMatch ? parseInt(verdMatch[1], 10) : undefined),
    });
  };

  const handleAddBlankRitual = () => {
    setEditingRitual({
      id: crypto.randomUUID(),
      name: '',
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
      discenteCost: 2,
      verdadeiroCost: 5,
      normalRoll: '',
      discenteRoll: '',
      verdadeiroRoll: '',
    });
  };

  const renderResourceBar = (
    label: string,
    barKey: 'hp' | 'pe' | 'san' | 'pd',
    bgClass: string,
    fillClass: string
  ) => {
    const bar = localSheet[barKey];
    const pct = bar.max > 0 ? Math.min(100, (bar.current / bar.max) * 100) : 0;

    // Quando Vida, Sanidade ou Determinação chegam a 0 -> 3 bolinhas clicáveis + botão CURAR + 0/max
    if (barKey !== 'pe' && bar.current <= 0) {
      const trackerKey = barKey;
      const dots: [boolean, boolean, boolean] =
        localSheet.zeroTrackers?.[trackerKey] ?? [false, false, false];

      return (
        <div>
          <div className="mb-1 text-center text-[11px] font-bold uppercase tracking-widest text-zinc-300">
            {label}
          </div>
          <div className="flex h-10 items-center justify-between gap-2 rounded border border-zinc-700 bg-[#17171c] px-3">
            {/* 3 bolinhas clicáveis à esquerda */}
            <div className="flex items-center gap-1.5">
              {dots.map((filled, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={readOnly}
                  onClick={() =>
                    updateSheet((p) => {
                      const prevTrackers = p.zeroTrackers ?? {
                        hp: [false, false, false] as [boolean, boolean, boolean],
                        san: [false, false, false] as [boolean, boolean, boolean],
                        pd: [false, false, false] as [boolean, boolean, boolean],
                      };
                      const nextDots: [boolean, boolean, boolean] = [
                        ...prevTrackers[trackerKey],
                      ];
                      nextDots[idx] = !nextDots[idx];
                      return {
                        ...p,
                        zeroTrackers: {
                          ...prevTrackers,
                          [trackerKey]: nextDots,
                        },
                      };
                    })
                  }
                  title={`Turno ${idx + 1} em 0`}
                  className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-zinc-500 transition hover:border-purple-400"
                >
                  {filled && (
                    <span className="h-2.5 w-2.5 rounded-full bg-zinc-200" />
                  )}
                </button>
              ))}
            </div>

            {/* Botão CURAR ao centro */}
            {!readOnly && (
              <button
                type="button"
                onClick={() =>
                  updateSheet((p) => {
                    const prevTrackers = p.zeroTrackers ?? {
                      hp: [false, false, false] as [boolean, boolean, boolean],
                      san: [false, false, false] as [boolean, boolean, boolean],
                      pd: [false, false, false] as [boolean, boolean, boolean],
                    };
                    return {
                      ...p,
                      [barKey]: { ...p[barKey], current: 1 },
                      zeroTrackers: {
                        ...prevTrackers,
                        [trackerKey]: [false, false, false],
                      },
                    };
                  })
                }
                className="rounded border border-emerald-500/80 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-400 transition hover:bg-emerald-600/15"
              >
                Curar
              </button>
            )}

            {/* 0 / max à direita */}
            <div className="font-mono-code text-sm font-extrabold text-white">
              0 / {bar.max}
            </div>
          </div>
        </div>
      );
    }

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
    <div className="min-h-screen overflow-x-hidden bg-[#111114] pb-24 text-zinc-100 lg:pb-16">
      {/* Cabeçalho Dossiê (Desktop: completo no topo; Mobile: barra de ações + conteúdo da aba Informações) */}
      <header className="border-b-2 border-zinc-800 bg-[#141418]">
        <div className="mx-auto max-w-[1440px] px-3 py-3 sm:px-6 sm:py-3.5">
          {/* Barra superior de ações (1 linha no mobile: Voltar à esquerda, Compartilhar + Configurações só ícone à direita) */}
          <div className={`${mobileTab === 'informacoes' ? 'mb-3' : 'lg:mb-3'} flex items-center justify-between gap-2`}>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-w-0 items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs font-bold text-zinc-300 hover:border-purple-500 hover:text-white sm:px-3"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Voltar aos Agentes</span>
            </button>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleCopyShareLink}
                title="Copiar link de visualização da ficha"
                className="inline-flex items-center gap-1.5 rounded border border-zinc-700 bg-zinc-900 p-2 text-xs font-semibold text-zinc-200 hover:border-purple-500 sm:px-2.5 sm:py-1.5"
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
                  className="inline-flex items-center gap-1.5 rounded border border-purple-500/70 bg-purple-600/10 p-2 text-xs font-semibold text-zinc-100 hover:bg-purple-600/20 sm:px-3 sm:py-1.5"
                >
                  <Settings className="h-4 w-4 text-purple-400" />
                  <span className="hidden sm:inline">Configurações</span>
                </button>
              )}
            </div>
          </div>

          {/* Bloco Principal estilo Documento Oficial (Ref 2) — Desktop sempre visível; Mobile visível na guia Informações */}
          <div
            className={`${
              mobileTab === 'informacoes' ? 'flex' : 'hidden lg:flex'
            } flex-col-reverse gap-4 sm:flex-row sm:items-stretch`}
          >
            {/* Formulário Tabelado à esquerda */}
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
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
                <div className="flex min-w-0 items-stretch border-b border-zinc-700 sm:border-b-0 sm:border-r">
                  <span className="flex w-20 shrink-0 items-center border-r border-zinc-700 bg-zinc-800/60 px-2 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-300 sm:w-24 sm:px-2.5">
                    Nome:
                  </span>
                  <input
                    type="text"
                    readOnly={readOnly}
                    value={localSheet.name}
                    onChange={(e) =>
                      updateSheet((p) => ({ ...p, name: e.target.value }))
                    }
                    className="min-w-0 w-full bg-transparent px-2.5 py-1.5 text-base font-bold text-white outline-none sm:px-3"
                  />
                </div>
                <div className="flex min-w-0 items-stretch">
                  <span className="flex w-20 shrink-0 items-center border-r border-zinc-700 bg-zinc-800/60 px-2 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-300 sm:w-24 sm:px-2.5">
                    Jogador:
                  </span>
                  <input
                    type="text"
                    readOnly={readOnly}
                    value={localSheet.playerName}
                    onChange={(e) =>
                      updateSheet((p) => ({ ...p, playerName: e.target.value }))
                    }
                    className="min-w-0 w-full bg-transparent px-2.5 py-1.5 text-sm text-zinc-200 outline-none sm:px-3"
                  />
                </div>
              </div>

              {/* Tabela Origem + Classe / Trilha */}
              <div className="grid border border-zinc-700 bg-[#18181c] sm:grid-cols-2">
                <div className="flex min-w-0 items-stretch border-b border-zinc-700 sm:border-b-0 sm:border-r">
                  <span className="flex w-20 shrink-0 items-center border-r border-zinc-700 bg-zinc-800/60 px-2 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-300 sm:w-24 sm:px-2.5">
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
                    className="min-w-0 w-full truncate bg-transparent px-2 py-1.5 text-xs font-semibold text-zinc-200 outline-none sm:px-2.5"
                  >
                    <option value="" className="bg-[#18181c]">Sem origem</option>
                    {ORIGENS.map((o) => (
                      <option key={o.id} value={o.name} className="bg-[#18181c]">
                        {o.name} ({o.source})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex min-w-0 items-stretch">
                  <span className="flex w-20 shrink-0 items-center border-r border-zinc-700 bg-zinc-800/60 px-2 py-2 text-[11px] font-bold uppercase tracking-wider text-zinc-300 sm:w-24 sm:px-2.5">
                    Classe:
                  </span>
                  <div className="grid min-w-0 flex-1 grid-cols-2">
                    <div className="flex min-w-0 items-center border-r border-zinc-700">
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
                        className="min-w-0 w-full truncate bg-transparent px-2 py-1.5 text-xs font-bold text-white outline-none sm:px-2.5"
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

          {/* Mobile: Descrição recolhível integrada logo abaixo das Informações */}
          <div
            className={`${
              mobileTab === 'informacoes' ? 'block lg:hidden' : 'hidden'
            } mt-4 space-y-2 border-t border-zinc-800 pt-3`}
          >
            <div className="font-typewriter text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-400">
              Dossiê &amp; Descrição
            </div>
            {DESCRIPTION_SECTIONS.map(([field, title, placeholder]) => {
              const isOpen = Boolean(openDescFields[field]);
              const hasContent = Boolean(localSheet.description[field]?.trim());
              return (
                <div
                  key={field}
                  className="rounded-lg border border-zinc-800 bg-[#18181c]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenDescFields((prev) => ({
                        ...prev,
                        [field]: !prev[field],
                      }))
                    }
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
                  >
                    <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-zinc-200">
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 text-purple-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-purple-400" />
                      )}
                      {title}
                    </span>
                    {!isOpen && hasContent && (
                      <span className="max-w-[160px] truncate text-[10px] text-zinc-500">
                        {localSheet.description[field]}
                      </span>
                    )}
                  </button>
                  {isOpen && (
                    <div className="border-t border-zinc-800 p-2.5">
                      <textarea
                        rows={4}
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
                        className="w-full resize-y rounded border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-xs text-zinc-200 placeholder-zinc-600 outline-none focus:border-purple-500"
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* Corpo Principal em 3 Colunas no Desktop (lg:grid-cols-12) | Guias Individuais no Mobile */}
      <main className="mx-auto grid max-w-[1440px] gap-6 px-3 pt-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:pt-5">
        {/* ================= COLUNA 1: ATRIBUTOS, BARRAS E DEFESA ================= */}
        <section
          className={`${
            mobileTab === 'atributos' ? 'block' : 'hidden lg:block'
          } min-w-0 space-y-4 lg:col-span-3`}
        >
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

          {/* Condições / Debuffs Ativos */}
          <div className="rounded-lg border border-zinc-800 bg-[#17171c] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <AlertTriangle
                  className={`h-3.5 w-3.5 ${
                    (localSheet.conditions ?? []).length > 0
                      ? 'text-amber-400'
                      : 'text-zinc-500'
                  }`}
                />
                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                  Condições
                  {(localSheet.conditions ?? []).length > 0 &&
                    ` (${(localSheet.conditions ?? []).length})`}
                </span>
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => setShowConditionsModal(true)}
                  className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] font-bold text-zinc-200 transition hover:border-purple-500 hover:text-purple-300"
                >
                  + Condições
                </button>
              )}
            </div>
            {(localSheet.conditions ?? []).length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(localSheet.conditions ?? []).map((cid) => {
                  const def = CONDITIONS.find((c) => c.id === cid);
                  if (!def) return null;
                  return (
                    <span
                      key={cid}
                      title={`${def.name}: ${def.shortEffect}`}
                      className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-950/50 px-2 py-0.5 text-[10px] font-bold text-rose-200"
                    >
                      {def.name}
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => toggleCondition(cid)}
                          className="ml-0.5 rounded hover:text-white"
                          title={`Remover ${def.name}`}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>
            )}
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
        <section
          className={`${
            mobileTab === 'pericias' ? 'block' : 'hidden lg:block'
          } min-w-0 space-y-2.5 lg:col-span-4`}
        >
          {/* Barra de pesquisa + filtro acima da caixa de Perícias */}
          <div className="space-y-2">
            <div className="relative flex min-w-0 items-center rounded-lg border border-zinc-700 bg-[#18181c] focus-within:border-purple-500">
              <Search className="pointer-events-none ml-3 h-4 w-4 shrink-0 text-zinc-500" />
              <input
                type="text"
                value={skillFilter}
                onChange={(e) => setSkillFilter(e.target.value)}
                placeholder="Buscar perícia"
                className="min-w-0 w-full flex-1 bg-transparent px-2.5 py-2 text-xs text-white placeholder-zinc-500 outline-none sm:text-sm"
              />
              <button
                type="button"
                onClick={() => setSkillFilterOpen((v) => !v)}
                title="Filtrar por atributo ou treinadas"
                className={`mr-1.5 rounded-md p-1.5 transition ${
                  skillFilterOpen || skillAttrFilter || skillTrainedOnly
                    ? 'border border-purple-500/60 bg-purple-600/20 text-purple-300'
                    : 'text-zinc-400 sm:hover:bg-zinc-800 sm:hover:text-zinc-200'
                }`}
              >
                <Filter className="h-4 w-4" />
              </button>
            </div>

            {skillFilterOpen && (
              <div className="space-y-2 rounded-lg border border-zinc-800 bg-[#18181c] p-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                    Filtrar Perícias
                  </span>
                  {(skillAttrFilter || skillTrainedOnly) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSkillAttrFilter('');
                        setSkillTrainedOnly(false);
                      }}
                      className="text-[10px] font-bold text-purple-300 hover:underline"
                    >
                      Limpar
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    ['agi', 'for', 'int', 'pre', 'vig'] as AttributeKey[]
                  ).map((k) => {
                    const active = skillAttrFilter === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSkillAttrFilter(active ? '' : k)}
                        className={`rounded border px-2.5 py-1 text-[11px] font-bold uppercase transition ${
                          active
                            ? 'border-purple-500 bg-purple-600/20 text-white'
                            : 'border-zinc-800 bg-[#141418] text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        {ATTR_LABELS[k]}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSkillTrainedOnly((v) => !v)}
                    className={`rounded border px-2.5 py-1 text-[11px] font-bold transition ${
                      skillTrainedOnly
                        ? 'border-purple-500 bg-purple-600/20 text-white'
                        : 'border-zinc-800 bg-[#141418] text-zinc-300 hover:border-zinc-600'
                    }`}
                  >
                    Treinadas
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-zinc-800/80 bg-[#151519] p-3 sm:p-3.5">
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
              {localSheet.skills
                .filter((sk) => {
                  if (
                    skillFilter.trim() &&
                    !sk.name
                      .toLowerCase()
                      .includes(skillFilter.trim().toLowerCase())
                  ) {
                    return false;
                  }
                  if (skillAttrFilter && sk.attribute !== skillAttrFilter) {
                    return false;
                  }
                  if (skillTrainedOnly && sk.training <= 0) {
                    return false;
                  }
                  return true;
                })
                .map((skill) => {
              const itemBonusInfo = equippedItemBonuses.skillBonuses[skill.id];
              const itemBonus = itemBonusInfo?.total ?? 0;
              const effectBonus = activeEffectsSummary.allSkillsBonus;
              const totalBonus =
                skill.training + skill.other + itemBonus + effectBonus;
              const colorClass = TRAINING_COLOR[skill.training];

              return (
                <div
                  key={skill.id}
                  className="grid grid-cols-12 items-center py-1 text-xs hover:bg-zinc-800/30"
                >
                  <button
                    type="button"
                    onClick={() =>
                      rollSheetTest(
                        `${skill.name} (${ATTR_LABELS[skill.attribute]})`,
                        skill.attribute,
                        totalBonus,
                        { skillId: skill.id }
                      )
                    }
                    className={`col-span-5 flex items-center gap-1.5 truncate text-left font-medium transition hover:text-purple-300 ${colorClass}`}
                    title={
                      itemBonusInfo
                        ? `Rolar ${skill.name} · Itens: ${itemBonusInfo.sources.join(', ')}`
                        : `Rolar ${skill.name}`
                    }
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
                    title={
                      itemBonusInfo
                        ? `Inclui bônus de item: ${itemBonusInfo.sources.join(', ')}`
                        : undefined
                    }
                    className={`font-mono-code col-span-2 text-center font-bold ${
                      itemBonus !== 0 ? 'text-purple-300 underline decoration-dotted' : colorClass
                    }`}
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
          </div>
        </section>

        {/* ================= COLUNA 3: ABAS (COMBATE / HABILIDADES / RITUAIS / INVENTÁRIO / DESCRIÇÃO) ================= */}
        <section
          className={`${
            ['combate', 'inventario', 'habilidades', 'rituais'].includes(
              mobileTab
            )
              ? 'flex'
              : 'hidden lg:flex'
          } min-w-0 flex-col space-y-4 lg:col-span-5`}
        >
          {/* Barra de Abas (Desktop apenas — no mobile usa a navbar de fichamento no topo) */}
          <div className="hidden flex-wrap gap-1 border-b border-zinc-800 pb-2 lg:flex">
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

              {(localSheet.activeEffects ?? []).length > 0 && (
                <div className="rounded-lg border border-purple-500/40 bg-purple-600/10 p-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-purple-300">
                      <Zap className="h-3.5 w-3.5" />
                      Efeitos Ativos em Cena ({(localSheet.activeEffects ?? []).length})
                    </span>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() =>
                          updateSheet((p) => ({ ...p, activeEffects: [] }))
                        }
                        className="text-[10px] font-bold text-rose-400 hover:underline"
                      >
                        Encerrar Cena
                      </button>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(localSheet.activeEffects ?? []).map((eff) => {
                      const targetName = eff.targetWeaponId
                        ? combatTargetWeapons.find(
                            (w) => w.id === eff.targetWeaponId
                          )?.label
                        : undefined;
                      return (
                        <span
                          key={eff.id}
                          title={eff.notes}
                          className="inline-flex items-center gap-1 rounded border border-purple-500/40 bg-zinc-900/90 px-2 py-0.5 text-[10px] font-semibold text-purple-200"
                        >
                          {eff.sourceName}
                          {eff.tierLabel ? ` (${eff.tierLabel})` : ''}
                          {targetName ? ` → ${targetName}` : ''}
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => deactivateEffectById(eff.id)}
                              className="ml-0.5 text-zinc-400 hover:text-rose-400"
                              title="Encerrar efeito"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </span>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2.5">
                {/* Ataque Desarmado Fixo (sempre disponível + herda Soqueira equipada + Mão Pesada + Artista Marcial + Efeitos) */}
                {(() => {
                  const matchesFilter =
                    'ataque desarmado'
                      .includes(attackFilter.toLowerCase()) ||
                    'desarmado'.includes(attackFilter.toLowerCase()) ||
                    'soqueira'.includes(attackFilter.toLowerCase());
                  if (!matchesFilter) return null;

                  const cardKey = 'unarmed-default';
                  const open = expandedAttackId === cardKey;
                  const lutaSkill = localSheet.skills.find(
                    (s) => s.id === 'luta'
                  );
                  const equippedSoqueira = localSheet.inventory.find(
                    (it) =>
                      it.equipped &&
                      it.name.toLowerCase().includes('soqueira')
                  );
                  const soqueiraMods = equippedSoqueira
                    ? getActiveItemMods(equippedSoqueira)
                    : [];

                  let soqAttackBonus = 0;
                  let soqDamageBonus = 0;
                  let soqThreatBonus = 0;
                  let soqDoubleThreat = false;
                  const soqExtraDamages: ExtraDamageEntry[] = [];

                  for (const mod of soqueiraMods) {
                    const ml = mod.name.toLowerCase();
                    if (ml.includes('certeira')) soqAttackBonus += 2;
                    if (ml.includes('cruel')) soqDamageBonus += 2;
                    if (ml.includes('perigosa')) soqThreatBonus += 2;
                    if (ml.includes('predadora')) soqDoubleThreat = true;
                    if (ml.includes('lancinante')) {
                      soqExtraDamages.push({
                        formula: '1d8',
                        type: 'Sangue',
                        multiplyOnCrit: true,
                        source: mod.name,
                      });
                    }
                    if (ml.includes('erosiva')) {
                      soqExtraDamages.push({
                        formula: '1d8',
                        type: 'Morte',
                        multiplyOnCrit: false,
                        source: mod.name,
                      });
                    }
                  }

                  const baseDie = passives.unarmedDie ?? '1d3';
                  const isLethal =
                    Boolean(passives.unarmedDie) || Boolean(equippedSoqueira);
                  const defaultUnarmedAttr: AttributeKey =
                    passives.unarmedAgile &&
                    localSheet.attributes.agi > localSheet.attributes.for
                      ? 'agi'
                      : 'for';
                  const activeUnarmedAttr: AttributeKey =
                    localSheet.unarmedAttribute ?? defaultUnarmedAttr;
                  const attrForRoll = localSheet.attributes[activeUnarmedAttr];
                  const attrLabel = ATTR_LABELS[activeUnarmedAttr];

                  const unarmedBuffs =
                    activeEffectsSummary.weaponBuffsByTarget['unarmed-default'];
                  const allUnarmedExtras = [
                    ...soqExtraDamages,
                    ...(unarmedBuffs?.extraDamages ?? []),
                  ];

                  const totalAtkBonus =
                    (lutaSkill ? lutaSkill.training + lutaSkill.other : 0) +
                    (equippedItemBonuses.skillBonuses['luta']?.total ?? 0) +
                    activeEffectsSummary.allSkillsBonus +
                    activeEffectsSummary.attackBonus +
                    soqAttackBonus +
                    (unarmedBuffs?.attackBonus ?? 0);

                  const totalFlatDmg =
                    attrForRoll +
                    (equippedSoqueira ? 1 : 0) +
                    soqDamageBonus +
                    passives.meleeDamage +
                    activeEffectsSummary.meleeDamageBonus;

                  const baseDmgFormula =
                    totalFlatDmg > 0
                      ? `${baseDie}+${totalFlatDmg}`
                      : totalFlatDmg < 0
                        ? `${baseDie}${totalFlatDmg}`
                        : baseDie;

                  let critThreat = Math.max(
                    1,
                    20 -
                      soqThreatBonus -
                      passives.meleeThreatBonus -
                      (unarmedBuffs?.threatBonus ?? 0)
                  );
                  if (soqDoubleThreat) {
                    const margin = Math.max(1, 21 - critThreat);
                    critThreat = Math.max(1, critThreat - margin);
                  }
                  const critMult = 2 + (unarmedBuffs?.multBonus ?? 0);
                  const critDisplay = `${critThreat}/x${critMult}`;

                  const extraSuffix = allUnarmedExtras
                    .map((e) => `+${e.formula}`)
                    .join('');
                  const extraText = allUnarmedExtras
                    .map((e) => `+${e.formula} ${e.type}`)
                    .join(' ');
                  const totalDmgFormula = `${baseDmgFormula}${extraSuffix}`;

                  const critBase = buildCriticalDamageFormula(
                    baseDmgFormula,
                    critMult
                  );
                  const critExtraSuffix = allUnarmedExtras
                    .map((e) =>
                      e.multiplyOnCrit
                        ? `+${buildCriticalDamageFormula(e.formula, critMult)}`
                        : `+${e.formula}`
                    )
                    .join('');
                  const critDmgFormula = `${critBase}${critExtraSuffix}`;

                  const bonusSources: string[] = [
                    `Base: ${baseDie}${passives.unarmedDie ? ' (Artista Marcial)' : ''}`,
                  ];
                  if (attrForRoll !== 0) {
                    bonusSources.push(
                      `${attrLabel} ${attrForRoll > 0 ? `+${attrForRoll}` : attrForRoll}`
                    );
                  }
                  if (equippedSoqueira) {
                    bonusSources.push(`${equippedSoqueira.name} (+1 dano, letal)`);
                  }
                  if (passives.meleeDamage > 0) {
                    bonusSources.push(`Mão Pesada (+${passives.meleeDamage} dano)`);
                  }
                  if (passives.meleeThreatBonus > 0) {
                    bonusSources.push(
                      `Técnica Letal (+${passives.meleeThreatBonus} margem)`
                    );
                  }
                  if (soqAttackBonus > 0) {
                    bonusSources.push(`Soqueira (+${soqAttackBonus} ataque)`);
                  }
                  if (soqDamageBonus > 0) {
                    bonusSources.push(`Soqueira (+${soqDamageBonus} dano)`);
                  }

                  return (
                    <div
                      key={cardKey}
                      className="rounded-lg border border-zinc-800 bg-[#1a1a1f]"
                    >
                      <div className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedAttackId(open ? null : cardKey)
                          }
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                        >
                          {open ? (
                            <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                          )}
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-sm font-bold text-white">
                                Ataque Desarmado
                              </span>
                              {equippedSoqueira && (
                                <span className="rounded bg-purple-600/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-purple-300">
                                  Soqueira
                                </span>
                              )}
                              {passives.unarmedDie && (
                                <span className="rounded border border-emerald-500/40 bg-emerald-600/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-300">
                                  Artista Marcial
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                              <span>
                                <strong className="text-purple-400">
                                  Dano:
                                </strong>{' '}
                                <span className="font-mono-code text-zinc-200">
                                  {baseDmgFormula}
                                  {extraText ? ` ${extraText}` : ''}
                                </span>
                              </span>
                              <span>
                                <strong className="text-purple-400">
                                  Crítico:
                                </strong>{' '}
                                <span className="font-mono-code text-zinc-200">
                                  {critDisplay}
                                </span>
                              </span>
                              <span className="text-zinc-400">
                                Impacto ({isLethal ? 'Letal' : 'Não-letal'})
                              </span>
                            </div>
                          </div>
                        </button>

                        <div className="flex flex-wrap items-center gap-1.5 pl-6 sm:pl-0">
                          <button
                            type="button"
                            onClick={() =>
                              rollSheetTest(
                                `Ataque Desarmado (Luta/${attrLabel})`,
                                activeUnarmedAttr,
                                totalAtkBonus,
                                { skillId: 'luta', isAttack: true, isMelee: true }
                              )
                            }
                            title={`Rolar ataque desarmado (${attrForRoll}d20${totalAtkBonus >= 0 ? `+${totalAtkBonus}` : totalAtkBonus})`}
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-bold text-zinc-200 hover:border-purple-500 hover:text-purple-300"
                          >
                            <Dices className="h-3.5 w-3.5" />
                            {totalAtkBonus >= 0
                              ? `+${totalAtkBonus}`
                              : totalAtkBonus}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              showRoll(
                                rollDiceFormula(
                                  `Dano: Ataque Desarmado${extraText ? ` (${extraText})` : ''}`,
                                  totalDmgFormula
                                )
                              )
                            }
                            title={`Rolar dano (${totalDmgFormula})`}
                            className="font-mono-code rounded border border-purple-500/40 bg-purple-600/15 px-2 py-1 text-[10px] font-bold text-purple-300 hover:bg-purple-600/30"
                          >
                            {totalDmgFormula}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              showRoll(
                                rollDiceFormula(
                                  `Crítico (${critDisplay}): Ataque Desarmado`,
                                  critDmgFormula
                                )
                              )
                            }
                            title={`Rolar crítico (${critDmgFormula})`}
                            className="font-mono-code rounded border border-rose-500/40 bg-rose-600/15 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-600/30"
                          >
                            Crít {critDmgFormula}
                          </button>
                        </div>
                      </div>

                      {open && (
                        <div className="space-y-2.5 border-t border-zinc-800 px-3.5 py-3 text-xs text-zinc-300">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] font-bold uppercase text-zinc-400">
                                Atributo Base (Ataque & Dano):
                              </span>
                              <select
                                disabled={readOnly}
                                value={activeUnarmedAttr}
                                onChange={(e) =>
                                  updateSheet((p) => ({
                                    ...p,
                                    unarmedAttribute: e.target
                                      .value as AttributeKey,
                                  }))
                                }
                                className="font-mono-code rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs font-bold text-white outline-none focus:border-purple-500"
                              >
                                {(
                                  ['for', 'agi', 'int', 'pre', 'vig'] as AttributeKey[]
                                ).map((k) => (
                                  <option key={k} value={k}>
                                    {ATTR_LABELS[k]} ({localSheet.attributes[k]})
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {bonusSources.map((src) => (
                              <span
                                key={src}
                                className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[10px] text-zinc-300"
                              >
                                {src}
                              </span>
                            ))}
                          </div>
                          {soqueiraMods.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {soqueiraMods.map((m) => (
                                <span
                                  key={m.id}
                                  className="rounded border border-purple-500/40 bg-purple-600/15 px-2 py-0.5 text-[10px] font-semibold text-purple-200"
                                >
                                  {m.name}
                                </span>
                              ))}
                            </div>
                          )}
                          <p className="leading-relaxed text-zinc-400">
                            Ataque corpo a corpo leve usando Luta ({attrLabel}).
                            Equipar uma <strong>Soqueira</strong> no Inventário ou
                            ativar o chip de <strong>Mão Pesada</strong>,{' '}
                            <strong>Artista Marcial</strong> e{' '}
                            <strong>Técnica Letal</strong> atualiza os valores
                            automaticamente.
                          </p>
                          {equippedSoqueira && !readOnly && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => openItemEditor(equippedSoqueira)}
                                className="text-xs font-semibold text-emerald-400 hover:underline"
                              >
                                Editar Soqueira
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })()}

                {/* Armas Geradas por Poderes / Rituais Ativos (ex: Arma de Sangue) */}
                {activeEffectsSummary.grantedWeapons
                  .filter((eff) =>
                    (eff.grantedWeapon?.name ?? '')
                      .toLowerCase()
                      .includes(attackFilter.toLowerCase())
                  )
                  .map((eff) => {
                    const gw = eff.grantedWeapon!;
                    const cardKey = `eff-${eff.id}`;
                    const open = expandedAttackId === cardKey;
                    const lutaSkill = localSheet.skills.find(
                      (s) => s.id === 'luta'
                    );
                    const gwAttrKey: AttributeKey =
                      gw.attackAttribute ?? lutaSkill?.attribute ?? 'for';
                    const gwAttrVal = localSheet.attributes[gwAttrKey];
                    const gwBuffs = activeEffectsSummary.weaponBuffsByTarget[eff.id];

                    const totalAtkBonus =
                      (lutaSkill ? lutaSkill.training + lutaSkill.other : 0) +
                      (equippedItemBonuses.skillBonuses['luta']?.total ?? 0) +
                      activeEffectsSummary.allSkillsBonus +
                      activeEffectsSummary.attackBonus +
                      (gwBuffs?.attackBonus ?? 0);

                    const effBaseDmg = adjustDamageFlat(
                      adjustDamageDice(gw.damage, passives.meleeExtraDice),
                      passives.meleeDamage +
                        activeEffectsSummary.meleeDamageBonus +
                        (gw.addAttrToDamage ? gwAttrVal : 0)
                    );
                    const gwExtras = gwBuffs?.extraDamages ?? [];
                    const extraText = gwExtras
                      .map((e) => `+${e.formula} ${e.type}`)
                      .join(' ');
                    const extraSuffix = gwExtras
                      .map((e) => `+${e.formula}`)
                      .join('');
                    const totalDmgFormula = `${effBaseDmg}${extraSuffix}`;

                    const critThreat = Math.max(
                      1,
                      gw.critThreshold -
                        passives.meleeThreatBonus -
                        (gwBuffs?.threatBonus ?? 0)
                    );
                    const critMult = gw.critMultiplier + (gwBuffs?.multBonus ?? 0);
                    const critDisplay = `${critThreat}/x${critMult}`;
                    const critDmgFormula = `${buildCriticalDamageFormula(effBaseDmg, critMult)}${gwExtras
                      .map((e) =>
                        e.multiplyOnCrit
                          ? `+${buildCriticalDamageFormula(e.formula, critMult)}`
                          : `+${e.formula}`
                      )
                      .join('')}`;

                    return (
                      <div
                        key={cardKey}
                        className="rounded-lg border border-purple-500/40 bg-[#1a1a1f]"
                      >
                        <div className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAttackId(open ? null : cardKey)
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            {open ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-sm font-bold text-white">
                                  {gw.name}
                                </span>
                                <span className="rounded bg-purple-600/25 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-purple-200">
                                  {eff.tierLabel || 'Ativo'}
                                </span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                                <span>
                                  <strong className="text-purple-400">
                                    Dano:
                                  </strong>{' '}
                                  <span className="font-mono-code text-zinc-200">
                                    {effBaseDmg}
                                    {extraText ? ` ${extraText}` : ''}
                                  </span>
                                </span>
                                <span>
                                  <strong className="text-purple-400">
                                    Crítico:
                                  </strong>{' '}
                                  <span className="font-mono-code text-zinc-200">
                                    {critDisplay}
                                  </span>
                                </span>
                                <span className="text-zinc-400">
                                  {gw.damageType}
                                </span>
                              </div>
                            </div>
                          </button>

                          <div className="flex flex-wrap items-center gap-1.5 pl-6 sm:pl-0">
                            <button
                              type="button"
                              onClick={() =>
                                rollSheetTest(
                                  `Ataque (Luta/${ATTR_LABELS[gwAttrKey]}): ${gw.name}`,
                                  gwAttrKey,
                                  totalAtkBonus,
                                  { skillId: 'luta', isAttack: true, isMelee: true }
                                )
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-bold text-zinc-200 hover:border-purple-500 hover:text-purple-300"
                            >
                              <Dices className="h-3.5 w-3.5" />
                              {totalAtkBonus >= 0
                                ? `+${totalAtkBonus}`
                                : totalAtkBonus}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                showRoll(
                                  rollDiceFormula(
                                    `Dano: ${gw.name}${extraText ? ` (${extraText})` : ''}`,
                                    totalDmgFormula
                                  )
                                )
                              }
                              className="font-mono-code rounded border border-purple-500/40 bg-purple-600/15 px-2 py-1 text-[10px] font-bold text-purple-300 hover:bg-purple-600/30"
                            >
                              {totalDmgFormula}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                showRoll(
                                  rollDiceFormula(
                                    `Crítico (${critDisplay}): ${gw.name}`,
                                    critDmgFormula
                                  )
                                )
                              }
                              className="font-mono-code rounded border border-rose-500/40 bg-rose-600/15 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-600/30"
                            >
                              Crít {critDmgFormula}
                            </button>
                          </div>
                        </div>

                        {open && (
                          <div className="space-y-2 border-t border-zinc-800 px-3.5 py-3 text-xs text-zinc-300">
                            <div className="flex flex-wrap items-center gap-3">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-bold uppercase text-zinc-400">
                                  Atributo:
                                </span>
                                <select
                                  disabled={readOnly}
                                  value={gwAttrKey}
                                  onChange={(e) =>
                                    updateSheet((p) => ({
                                      ...p,
                                      activeEffects: (p.activeEffects ?? []).map(
                                        (x) =>
                                          x.id === eff.id && x.grantedWeapon
                                            ? {
                                                ...x,
                                                grantedWeapon: {
                                                  ...x.grantedWeapon,
                                                  attackAttribute: e.target
                                                    .value as AttributeKey,
                                                },
                                              }
                                            : x
                                      ),
                                    }))
                                  }
                                  className="font-mono-code rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-bold text-white outline-none"
                                >
                                  {(
                                    ['for', 'agi', 'int', 'pre', 'vig'] as AttributeKey[]
                                  ).map((k) => (
                                    <option key={k} value={k}>
                                      {ATTR_LABELS[k]} ({localSheet.attributes[k]})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-300">
                                <input
                                  type="checkbox"
                                  disabled={readOnly}
                                  checked={Boolean(gw.addAttrToDamage)}
                                  onChange={(e) =>
                                    updateSheet((p) => ({
                                      ...p,
                                      activeEffects: (p.activeEffects ?? []).map(
                                        (x) =>
                                          x.id === eff.id && x.grantedWeapon
                                            ? {
                                                ...x,
                                                grantedWeapon: {
                                                  ...x.grantedWeapon,
                                                  addAttrToDamage: e.target.checked,
                                                },
                                              }
                                            : x
                                      ),
                                    }))
                                  }
                                  className="h-3.5 w-3.5 accent-purple-500"
                                />
                                Somar {ATTR_LABELS[gwAttrKey]} no dano
                              </label>
                            </div>
                            {eff.notes && (
                              <p className="text-zinc-400">{eff.notes}</p>
                            )}
                            {!readOnly && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => deactivateEffectById(eff.id)}
                                  className="text-xs font-semibold text-rose-400 hover:underline"
                                >
                                  Encerrar {eff.sourceName}
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                {/* Armas Equipadas no Inventário */}
                {localSheet.inventory
                  .filter(
                    (it) =>
                      (it.type === 'Arma' ||
                        ((it.type === 'Item Amaldiçoado' ||
                          it.type === 'Item Paranormal') &&
                          Boolean(it.damage))) &&
                      it.equipped &&
                      it.name.toLowerCase().includes(attackFilter.toLowerCase())
                  )
                  .map((wp) => {
                    const cardKey = `inv-${wp.id}`;
                    const open = expandedAttackId === cardKey;
                    const rawStats = computeWeaponCombatStats(wp);
                    const isMeleeWeapon = rawStats.skillId === 'luta';
                    const skill = localSheet.skills.find(
                      (s) => s.id === rawStats.skillId
                    );
                    const wpAttrKey: AttributeKey =
                      wp.attackAttribute ?? skill?.attribute ?? 'for';
                    const attrVal = localSheet.attributes[wpAttrKey];
                    const attrDmgBonus = wp.addAttrToDamage ? attrVal : 0;

                    const wpBuffs = activeEffectsSummary.weaponBuffsByTarget[wp.id];
                    const combinedExtras = [
                      ...rawStats.extraDamages,
                      ...(wpBuffs?.extraDamages ?? []),
                    ];

                    const effDmgWithPassives = adjustDamageFlat(
                      isMeleeWeapon
                        ? adjustDamageDice(
                            rawStats.effectiveDamage,
                            passives.meleeExtraDice
                          )
                        : rawStats.effectiveDamage,
                      (isMeleeWeapon
                        ? passives.meleeDamage +
                          activeEffectsSummary.meleeDamageBonus
                        : 0) + attrDmgBonus
                    );
                    const effSecWithPassives = rawStats.effectiveSecondary
                      ? adjustDamageFlat(
                          isMeleeWeapon
                            ? adjustDamageDice(
                                rawStats.effectiveSecondary,
                                passives.meleeExtraDice
                              )
                            : rawStats.effectiveSecondary,
                          (isMeleeWeapon
                            ? passives.meleeDamage +
                              activeEffectsSummary.meleeDamageBonus
                            : 0) + attrDmgBonus
                        )
                      : '';
                    const effCritThreat = Math.max(
                      1,
                      rawStats.crit.threat -
                        (isMeleeWeapon ? passives.meleeThreatBonus : 0) -
                        (wpBuffs?.threatBonus ?? 0)
                    );
                    const effCritMult =
                      rawStats.crit.mult + (wpBuffs?.multBonus ?? 0);
                    const effCritDisplay =
                      effCritThreat === 20 && effCritMult > 2
                        ? `x${effCritMult}`
                        : `${effCritThreat}/x${effCritMult}`;
                    const extraRollSuffix = combinedExtras
                      .map((e) => `+${e.formula}`)
                      .join('');
                    const critBaseWithPassives = buildCriticalDamageFormula(
                      effDmgWithPassives,
                      effCritMult
                    );
                    const critExtraSuffix = combinedExtras
                      .map((e) =>
                        e.multiplyOnCrit
                          ? `+${buildCriticalDamageFormula(e.formula, effCritMult)}`
                          : `+${e.formula}`
                      )
                      .join('');
                    const stats = {
                      ...rawStats,
                      extraDamages: combinedExtras,
                      crit: {
                        threat: effCritThreat,
                        mult: effCritMult,
                        display: effCritDisplay,
                      },
                      effectiveDamage: effDmgWithPassives,
                      effectiveSecondary: effSecWithPassives,
                      totalDamageFormula: `${effDmgWithPassives}${extraRollSuffix}`,
                      totalSecondaryFormula: effSecWithPassives
                        ? `${effSecWithPassives}${extraRollSuffix}`
                        : '',
                      critDamage: `${critBaseWithPassives}${critExtraSuffix}`,
                    };
                    const totalAtkBonus =
                      (skill ? skill.training + skill.other : 0) +
                      (equippedItemBonuses.skillBonuses[stats.skillId]?.total ??
                        0) +
                      activeEffectsSummary.allSkillsBonus +
                      (isMeleeWeapon ? activeEffectsSummary.attackBonus : 0) +
                      (wpBuffs?.attackBonus ?? 0) +
                      stats.attackBonus;
                    const subtitle = formatItemSubtitle(wp);
                    const extraText = stats.extraDamages
                      .map((e) => `+${e.formula} ${e.type}`)
                      .join(' ');
                    const damageLabel = stats.effectiveSecondary
                      ? `${stats.effectiveDamage}/${stats.effectiveSecondary}${extraText ? ` ${extraText}` : ''}`
                      : `${stats.effectiveDamage}${extraText ? ` ${extraText}` : ''}`;
                    const mods = wp.appliedMods ?? [];

                    return (
                      <div
                        key={cardKey}
                        className="rounded-lg border border-zinc-800 bg-[#1a1a1f]"
                      >
                        <div className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAttackId(open ? null : cardKey)
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            {open ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-sm font-bold text-white">
                                  {wp.name}
                                </span>
                                <span className="rounded bg-purple-600/20 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-purple-300">
                                  Equipada
                                </span>
                                {mods.length > 0 && (
                                  <span className="whitespace-nowrap rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[9px] font-bold text-zinc-300">
                                    {mods.length}{' '}
                                    {mods.length === 1 ? 'melhoria' : 'melhorias'}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                                <span>
                                  <strong className="text-purple-400">
                                    Dano:
                                  </strong>{' '}
                                  <span className="font-mono-code text-zinc-200">
                                    {damageLabel}
                                  </span>
                                </span>
                                <span>
                                  <strong className="text-purple-400">
                                    Crítico:
                                  </strong>{' '}
                                  <span className="font-mono-code text-zinc-200">
                                    {stats.crit.display}
                                  </span>
                                </span>
                                {wp.damageType && (
                                  <span className="text-zinc-400">
                                    {formatDamageType(wp.damageType)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>

                          <div className="flex flex-wrap items-center gap-1.5 pl-6 sm:pl-0">
                            <button
                              type="button"
                              onClick={() =>
                                rollSheetTest(
                                  `Ataque (${skill?.name ?? 'Luta'}/${ATTR_LABELS[wpAttrKey]}): ${wp.name}`,
                                  wpAttrKey,
                                  totalAtkBonus,
                                  {
                                    skillId: stats.skillId,
                                    isAttack: true,
                                    isMelee: isMeleeWeapon,
                                  }
                                )
                              }
                              title={`Rolar ataque (${skill?.name ?? 'Luta'}: ${attrVal}d20${totalAtkBonus >= 0 ? `+${totalAtkBonus}` : totalAtkBonus})`}
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-bold text-zinc-200 hover:border-purple-500 hover:text-purple-300"
                            >
                              <Dices className="h-3.5 w-3.5" />
                              {totalAtkBonus >= 0
                                ? `+${totalAtkBonus}`
                                : totalAtkBonus}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                showRoll(
                                  rollDiceFormula(
                                    `Dano: ${wp.name}${extraText ? ` (${extraText})` : ''}`,
                                    stats.totalDamageFormula
                                  )
                                )
                              }
                              title={`Rolar dano (${stats.totalDamageFormula})`}
                              className="font-mono-code rounded border border-purple-500/40 bg-purple-600/15 px-2 py-1 text-[10px] font-bold text-purple-300 hover:bg-purple-600/30"
                            >
                              {stats.totalDamageFormula}
                            </button>
                            {stats.totalSecondaryFormula && (
                              <button
                                type="button"
                                onClick={() =>
                                  showRoll(
                                    rollDiceFormula(
                                      `Dano 2º: ${wp.name}${extraText ? ` (${extraText})` : ''}`,
                                      stats.totalSecondaryFormula
                                    )
                                  )
                                }
                                title={`Rolar dano secundário (${stats.totalSecondaryFormula})`}
                                className="font-mono-code rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-[10px] font-bold text-zinc-200 hover:border-purple-500"
                              >
                                {stats.totalSecondaryFormula}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                showRoll(
                                  rollDiceFormula(
                                    `Crítico (${stats.crit.display}): ${wp.name}`,
                                    stats.critDamage
                                  )
                                )
                              }
                              title={`Rolar dano crítico (${stats.critDamage})`}
                              className="font-mono-code rounded border border-rose-500/40 bg-rose-600/15 px-2 py-1 text-[10px] font-bold text-rose-300 hover:bg-rose-600/30"
                            >
                              Crít {stats.critDamage}
                            </button>
                          </div>
                        </div>

                        {open && (
                          <div className="space-y-2.5 border-t border-zinc-800 px-3.5 py-3 text-xs text-zinc-300">
                            {subtitle && (
                              <div className="text-[11px] italic text-zinc-400">
                                {subtitle}
                              </div>
                            )}
                            <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                              <span>
                                <strong className="text-purple-400">
                                  Perícia:
                                </strong>{' '}
                                {skill?.name ?? 'Luta'}
                              </span>
                              {wp.range && (
                                <span>
                                  <strong className="text-purple-400">
                                    Alcance:
                                  </strong>{' '}
                                  {wp.range}
                                </span>
                              )}
                              <span>
                                <strong className="text-purple-400">
                                  Categoria:
                                </strong>{' '}
                                {wp.category}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-3">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-bold uppercase text-zinc-400">
                                  Atributo:
                                </span>
                                <select
                                  disabled={readOnly}
                                  value={wpAttrKey}
                                  onChange={(e) =>
                                    updateSheet((p) => ({
                                      ...p,
                                      inventory: p.inventory.map((x) =>
                                        x.id === wp.id
                                          ? {
                                              ...x,
                                              attackAttribute: e.target
                                                .value as AttributeKey,
                                            }
                                          : x
                                      ),
                                    }))
                                  }
                                  className="font-mono-code rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-[11px] font-bold text-white outline-none focus:border-purple-500"
                                >
                                  {(
                                    ['for', 'agi', 'int', 'pre', 'vig'] as AttributeKey[]
                                  ).map((k) => (
                                    <option key={k} value={k}>
                                      {ATTR_LABELS[k]} ({localSheet.attributes[k]})
                                    </option>
                                  ))}
                                </select>
                              </div>
                              <label className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-zinc-300">
                                <input
                                  type="checkbox"
                                  disabled={readOnly}
                                  checked={Boolean(wp.addAttrToDamage)}
                                  onChange={(e) =>
                                    updateSheet((p) => ({
                                      ...p,
                                      inventory: p.inventory.map((x) =>
                                        x.id === wp.id
                                          ? {
                                              ...x,
                                              addAttrToDamage: e.target.checked,
                                            }
                                          : x
                                      ),
                                    }))
                                  }
                                  className="h-3.5 w-3.5 accent-purple-500"
                                />
                                Somar {ATTR_LABELS[wpAttrKey]} no dano
                              </label>
                            </div>
                            {mods.length > 0 && (
                              <div className="space-y-1">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                  Melhorias aplicadas
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {mods.map((m) => (
                                    <span
                                      key={m.id}
                                      className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                                        m.active === false
                                          ? 'border-zinc-700 bg-zinc-900/50 text-zinc-500 line-through'
                                          : 'border-purple-500/40 bg-purple-600/15 text-purple-200'
                                      }`}
                                    >
                                      {m.name}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                            {wp.description && (
                              <p className="whitespace-pre-line leading-relaxed text-zinc-300">
                                {wp.description}
                              </p>
                            )}
                            {!readOnly && (
                              <div className="flex items-center justify-between pt-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateSheet((p) => ({
                                      ...p,
                                      inventory: p.inventory.map((x) =>
                                        x.id === wp.id
                                          ? { ...x, equipped: false }
                                          : x
                                      ),
                                    }))
                                  }
                                  className="text-xs font-semibold text-zinc-400 hover:text-zinc-200 hover:underline"
                                >
                                  Desequipar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openItemEditor(wp)}
                                  className="text-xs font-semibold text-emerald-400 hover:underline"
                                >
                                  Editar item
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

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
                        <div className="flex flex-col gap-2.5 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between">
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

                          <div className="flex flex-wrap items-center gap-1.5 pl-6 sm:pl-0">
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

              {/* Seção recolhível: Manobras de Combate (estilo Grimório Ritualístico) */}
              <div className="space-y-2.5 border-t-2 border-zinc-800 pt-4">
                <button
                  type="button"
                  onClick={() => setManeuversOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2">
                    {maneuversOpen ? (
                      <ChevronUp className="h-4 w-4 text-purple-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-purple-400" />
                    )}
                    <span className="font-typewriter text-xs font-extrabold uppercase tracking-wider text-purple-300">
                      Manobras de Combate ({COMBAT_MANEUVERS.length})
                    </span>
                  </div>
                  <span className="text-[10px] text-zinc-400">
                    {maneuversOpen ? 'Recolher' : 'Expandir manobras'}
                  </span>
                </button>

                {maneuversOpen && (
                  <div className="space-y-2">
                    {COMBAT_MANEUVERS.map((man) => {
                      const open = expandedManeuverId === man.id;
                      const skill = localSheet.skills.find(
                        (s) => s.id === man.skillId
                      );
                      const attrVal = skill
                        ? localSheet.attributes[skill.attribute]
                        : localSheet.attributes.for;
                      const bonus =
                        (skill ? skill.training + skill.other : 0) +
                        (equippedItemBonuses.skillBonuses[man.skillId]?.total ??
                          0);

                      return (
                        <div
                          key={man.id}
                          className="rounded-lg border border-zinc-800 bg-[#1a1a1f]"
                        >
                          <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedManeuverId(open ? null : man.id)
                              }
                              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                            >
                              {open ? (
                                <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                              ) : (
                                <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                              )}
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-bold text-white">
                                    {man.name}
                                  </span>
                                  <SourceBadge source={man.source} />
                                </div>
                                <div className="mt-0.5 text-[11px] text-zinc-400">
                                  {man.summary}
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                rollSheetTest(
                                  `Manobra: ${man.name} (${skill?.name ?? 'Luta'})`,
                                  skill?.attribute ?? 'for',
                                  bonus + activeEffectsSummary.allSkillsBonus,
                                  {
                                    skillId: man.skillId,
                                    isAttack: man.skillId === 'luta',
                                    isMelee: man.skillId === 'luta',
                                  }
                                )
                              }
                              title={`Rolar ${man.name} (${skill?.name ?? 'Luta'}: ${attrVal}d20${bonus >= 0 ? `+${bonus}` : bonus})`}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-[10px] font-bold text-zinc-200 hover:border-purple-500 hover:text-purple-300"
                            >
                              <Dices className="h-3.5 w-3.5" />
                              {bonus >= 0 ? `+${bonus}` : bonus}
                            </button>
                          </div>

                          {open && (
                            <div className="border-t border-zinc-800 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-300">
                              <p className="whitespace-pre-line">
                                {man.description}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ---------- ABA HABILIDADES ---------- */}
          {activeTab === 'habilidades' && (
            <div className="space-y-3.5">
              <div className="flex items-center gap-2">
                <div className="relative flex min-w-0 flex-1 items-center rounded-lg border border-zinc-700 bg-[#18181c] focus-within:border-purple-500">
                  <Search className="pointer-events-none ml-3 h-4 w-4 shrink-0 text-zinc-500" />
                  <input
                    type="text"
                    value={abilityFilter}
                    onChange={(e) => setAbilityFilter(e.target.value)}
                    placeholder="Buscar habilidade"
                    className="min-w-0 w-full flex-1 bg-transparent px-2.5 py-2 text-xs text-white placeholder-zinc-500 outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setAbilityFilterOpen((v) => !v)}
                    title="Filtrar por categoria"
                    className={`mr-1.5 shrink-0 rounded-md p-1.5 transition ${
                      abilityFilterOpen || abilityCatFilter
                        ? 'border border-purple-500/60 bg-purple-600/20 text-purple-300'
                        : 'text-zinc-400 sm:hover:bg-zinc-800 sm:hover:text-zinc-200'
                    }`}
                  >
                    <Filter className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setAbilitySort((s) =>
                      s === 'none' ? 'asc' : s === 'asc' ? 'desc' : 'none'
                    )
                  }
                  title={
                    abilitySort === 'asc'
                      ? 'Ordenado A–Z (clique para Z–A)'
                      : abilitySort === 'desc'
                        ? 'Ordenado Z–A (clique para ordem padrão)'
                        : 'Ordenar A–Z'
                  }
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
                    abilitySort !== 'none'
                      ? 'border-purple-500 bg-purple-600/20 text-purple-300'
                      : 'border-zinc-700 bg-[#18181c] text-zinc-300 hover:border-purple-500'
                  }`}
                >
                  {abilitySort === 'desc' ? (
                    <ArrowUpZA className="h-4 w-4" />
                  ) : (
                    <ArrowDownAZ className="h-4 w-4" />
                  )}
                </button>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setShowAbilityCatalog(true)}
                    className="h-9 shrink-0 rounded-lg bg-purple-600 px-3.5 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    Adicionar
                  </button>
                )}
              </div>

              {abilityFilterOpen && (
                <div className="space-y-2 rounded-lg border border-zinc-800 bg-[#18181c] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Categoria
                    </span>
                    {abilityCatFilter && (
                      <button
                        type="button"
                        onClick={() => setAbilityCatFilter('')}
                        className="text-[10px] font-bold text-purple-300 hover:underline"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        ['origem', 'Origem'],
                        ['paranormal', 'Paranormais'],
                        ['trilha', 'Trilhas'],
                        ['classe_geral', 'Poderes de classe/gerais'],
                      ] as const
                    ).map(([key, label]) => {
                      const active = abilityCatFilter === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setAbilityCatFilter(active ? '' : key)
                          }
                          className={`rounded-lg border px-2.5 py-2 text-center text-xs font-bold transition ${
                            active
                              ? 'border-purple-500 bg-purple-600/20 text-white'
                              : 'border-zinc-800 bg-[#141418] text-zinc-300 hover:border-zinc-600'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                {(() => {
                  const list = localSheet.abilities.filter((h) => {
                    if (
                      abilityFilter.trim() &&
                      !h.name
                        .toLowerCase()
                        .includes(abilityFilter.trim().toLowerCase())
                    ) {
                      return false;
                    }
                    if (abilityCatFilter) {
                      const cat = (h.category || '').toLowerCase();
                      const nm = h.name.toLowerCase();
                      if (
                        abilityCatFilter === 'origem' &&
                        !cat.includes('origem') &&
                        !nm.startsWith('origem')
                      ) {
                        return false;
                      }
                      if (
                        abilityCatFilter === 'paranormal' &&
                        !cat.includes('paranormal')
                      ) {
                        return false;
                      }
                      if (
                        abilityCatFilter === 'trilha' &&
                        !cat.includes('trilha')
                      ) {
                        return false;
                      }
                      if (abilityCatFilter === 'classe_geral') {
                        const isOther =
                          cat.includes('origem') ||
                          nm.startsWith('origem') ||
                          cat.includes('paranormal') ||
                          cat.includes('trilha');
                        if (isOther) return false;
                      }
                    }
                    return true;
                  });
                  if (abilitySort === 'asc') {
                    list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
                  } else if (abilitySort === 'desc') {
                    list.sort((a, b) => b.name.localeCompare(a.name, 'pt-BR'));
                  }
                  return list;
                })().map((ab) => {
                    const open = expandedAbilityId === ab.id;
                    const passive = getAbilityPassiveBonus(ab, localSheet);
                    const activatable = getActivatableAbilitySpec(ab);
                    const isEffectActive = Boolean(
                      (localSheet.activeEffects ?? []).some(
                        (e) => e.sourceId === ab.id
                      )
                    );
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
                            <span className="hidden sm:inline-flex">
                              <SourceBadge source={ab.source} />
                            </span>
                            {formatted.adapted && (
                              <span className="hidden shrink-0 rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] font-bold text-zinc-300 sm:inline-flex">
                                Adaptada
                              </span>
                            )}
                          </button>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {activatable && !readOnly && (
                              <button
                                type="button"
                                onClick={() =>
                                  isEffectActive
                                    ? deactivateEffectsBySource(ab.id)
                                    : openActivationFlow(activatable)
                                }
                                title={
                                  isEffectActive
                                    ? 'Efeito ativo em cena — clique para encerrar'
                                    : `Ativar ${ab.name}`
                                }
                                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[10px] font-bold transition ${
                                  isEffectActive
                                    ? 'border border-emerald-500/50 bg-emerald-600/20 text-emerald-300 hover:bg-rose-600/20 hover:text-rose-300'
                                    : 'bg-purple-600 text-white hover:bg-purple-500'
                                }`}
                              >
                                <Zap className="h-3 w-3" />
                                {isEffectActive
                                  ? 'Ativo'
                                  : `Ativar${
                                      activatable.tiers.length === 1 &&
                                      activatable.tiers[0].peCost > 0
                                        ? ` (${
                                            activatable.tiers[0].peCost +
                                            conditionImpact.peCostIncrease
                                          } ${ruleFlags.useDetermination ? 'PD' : 'PE'})`
                                        : ''
                                    }`}
                              </button>
                            )}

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
                        </div>

                        {open && (
                          <div className="space-y-3 border-t border-purple-500/40 px-4 py-3 text-xs text-zinc-200">
                            {(ab.source || formatted.adapted) && (
                              <div className="flex flex-wrap items-center gap-1.5 sm:hidden">
                                <SourceBadge source={ab.source} />
                                {formatted.adapted && (
                                  <span className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5 text-[10px] font-bold text-zinc-300">
                                    Adaptada
                                  </span>
                                )}
                              </div>
                            )}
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
                <div className="relative flex min-w-0 flex-1 items-center rounded-lg border border-zinc-700 bg-[#18181c] focus-within:border-purple-500">
                  <Search className="pointer-events-none ml-3 h-4 w-4 shrink-0 text-zinc-500" />
                  <input
                    type="text"
                    value={ritualFilter}
                    onChange={(e) => setRitualFilter(e.target.value)}
                    placeholder="Buscar ritual"
                    className="min-w-0 w-full flex-1 bg-transparent px-2.5 py-2 text-xs text-white placeholder-zinc-500 outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setRitualFilterOpen((v) => !v)}
                    title="Filtrar por elemento e círculo"
                    className={`mr-1.5 shrink-0 rounded-md p-1.5 transition ${
                      ritualFilterOpen ||
                      ritualElemFilter ||
                      ritualCircleFilter > 0
                        ? 'border border-purple-500/60 bg-purple-600/20 text-purple-300'
                        : 'text-zinc-400 sm:hover:bg-zinc-800 sm:hover:text-zinc-200'
                    }`}
                  >
                    <Filter className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setRitualSort((s) =>
                      s === 'none' ? 'asc' : s === 'asc' ? 'desc' : 'none'
                    )
                  }
                  title={
                    ritualSort === 'asc'
                      ? 'Ordenado A–Z (clique para Z–A)'
                      : ritualSort === 'desc'
                        ? 'Ordenado Z–A (clique para ordem padrão)'
                        : 'Ordenar A–Z'
                  }
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
                    ritualSort !== 'none'
                      ? 'border-purple-500 bg-purple-600/20 text-purple-300'
                      : 'border-zinc-700 bg-[#18181c] text-zinc-300 hover:border-purple-500'
                  }`}
                >
                  {ritualSort === 'desc' ? (
                    <ArrowUpZA className="h-4 w-4" />
                  ) : (
                    <ArrowDownAZ className="h-4 w-4" />
                  )}
                </button>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setShowRitualCatalog(true)}
                    className="h-9 shrink-0 rounded-lg bg-purple-600 px-3.5 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    Adicionar
                  </button>
                )}
              </div>

              {ritualFilterOpen && (
                <div className="space-y-2.5 rounded-lg border border-zinc-800 bg-[#18181c] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Elemento
                    </span>
                    {(ritualElemFilter || ritualCircleFilter > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          setRitualElemFilter('');
                          setRitualCircleFilter(0);
                        }}
                        className="text-[10px] font-bold text-purple-300 hover:underline"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {['Conhecimento', 'Energia', 'Morte', 'Sangue', 'Medo'].map(
                      (el) => {
                        const active = ritualElemFilter === el;
                        return (
                          <button
                            key={el}
                            type="button"
                            title={el}
                            onClick={() =>
                              setRitualElemFilter(active ? '' : el)
                            }
                            className={`rounded border px-2.5 py-1 text-xs font-bold transition ${
                              active
                                ? 'border-purple-500 bg-purple-600/20 text-white'
                                : 'border-zinc-800 bg-[#141418] text-zinc-300 hover:border-zinc-600'
                            }`}
                          >
                            {abbreviateElement(el)}
                          </button>
                        );
                      }
                    )}
                  </div>
                  <div>
                    <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Círculo
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {[1, 2, 3, 4].map((c) => {
                        const active = ritualCircleFilter === c;
                        return (
                          <button
                            key={c}
                            type="button"
                            onClick={() =>
                              setRitualCircleFilter(active ? 0 : c)
                            }
                            className={`rounded border px-2.5 py-1 text-xs font-bold transition ${
                              active
                                ? 'border-purple-500 bg-purple-600/20 text-white'
                                : 'border-zinc-800 bg-[#141418] text-zinc-300 hover:border-zinc-600'
                            }`}
                          >
                            {c}º Circ.
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Bloco de Capacidade de Rituais (recolhível) */}
              <div className="rounded-lg border border-zinc-800 bg-[#1a1a1f] text-xs">
                <button
                  type="button"
                  onClick={() => setRitualLimitsOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {ritualLimitsOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                    )}
                    <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">
                      DT &amp; Limites de Rituais
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono-code text-[11px] font-bold">
                    <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-200">
                      DT {ritualDT}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 ${
                        ritualCapacity.knownCount > ritualCapacity.knownLimit
                          ? 'border-purple-500/70 bg-purple-600/10 text-purple-400'
                          : 'border-zinc-700 bg-zinc-900 text-zinc-200'
                      }`}
                    >
                      {ritualCapacity.knownCount}/{ritualCapacity.knownLimit}
                    </span>
                  </div>
                </button>

                {ritualLimitsOpen && (
                  <div className="space-y-2.5 border-t border-zinc-800 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          DT de Rituais
                        </span>
                        <div className="font-mono-code rounded border border-zinc-600 bg-zinc-900 px-2.5 py-1 text-sm font-extrabold text-white">
                          {ritualDT}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          Círculo Máx.
                        </span>
                        <div className="font-mono-code rounded border border-zinc-600 bg-zinc-900 px-2.5 py-1 text-sm font-extrabold text-white">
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
                          className={`font-mono-code rounded border px-2.5 py-1 text-sm font-extrabold ${
                            ritualCapacity.knownCount >
                            ritualCapacity.knownLimit
                              ? 'border-purple-500/70 bg-purple-600/10 text-purple-400'
                              : 'border-zinc-600 bg-zinc-900 text-white'
                          }`}
                        >
                          {ritualCapacity.knownCount} /{' '}
                          {ritualCapacity.knownLimit}
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-[112px_repeat(4,minmax(0,1fr))] items-center gap-1.5 sm:grid-cols-[142px_repeat(4,minmax(0,1fr))] sm:gap-2">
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

                    <div className="grid grid-cols-[112px_repeat(4,minmax(0,1fr))] items-center gap-1.5 sm:grid-cols-[142px_repeat(4,minmax(0,1fr))] sm:gap-2">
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
                                ? 'border-purple-500/70 bg-purple-600/10 text-purple-400'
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
                              ? 'border-purple-500/70 bg-purple-600/10 text-purple-400'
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
                )}
              </div>

              {(() => {
                const matchingRituals = localSheet.rituals.filter((r) => {
                  if (
                    ritualFilter.trim() &&
                    !r.name
                      .toLowerCase()
                      .includes(ritualFilter.trim().toLowerCase())
                  ) {
                    return false;
                  }
                  if (
                    ritualElemFilter &&
                    r.element !== ritualElemFilter &&
                    r.element !== 'Varia'
                  ) {
                    return false;
                  }
                  if (ritualCircleFilter > 0 && r.circle !== ritualCircleFilter) {
                    return false;
                  }
                  return true;
                });
                if (ritualSort === 'asc') {
                  matchingRituals.sort((a, b) =>
                    a.name.localeCompare(b.name, 'pt-BR')
                  );
                } else if (ritualSort === 'desc') {
                  matchingRituals.sort((a, b) =>
                    b.name.localeCompare(a.name, 'pt-BR')
                  );
                }
                const knownList = ritualCapacity.hasGrimoire
                  ? matchingRituals.filter((r) => !r.inGrimoire)
                  : matchingRituals;
                const grimoireList = ritualCapacity.hasGrimoire
                  ? matchingRituals.filter((r) => r.inGrimoire)
                  : [];

                const renderRitualCard = (rit: AgentRitual) => {
                  const open = expandedRitualId === rit.id;
                  const activatable = getActivatableRitualSpec(rit);
                  const isEffectActive = Boolean(
                    (localSheet.activeEffects ?? []).some(
                      (e) => e.sourceId === rit.id
                    )
                  );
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
                            <span className="hidden shrink-0 rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-purple-300 sm:inline-flex">
                              {abbreviateElement(rit.element)} {rit.circle}º
                            </span>
                            <span className="hidden sm:inline-flex">
                              <SourceBadge source={rit.source} />
                            </span>
                          </button>

                          {activatable && !readOnly && (
                            <button
                              type="button"
                              onClick={() =>
                                isEffectActive
                                  ? deactivateEffectsBySource(rit.id)
                                  : openActivationFlow(activatable)
                              }
                              title={
                                isEffectActive
                                  ? 'Ritual ativo em cena — clique para encerrar'
                                  : `Conjurar e ativar ${rit.name}`
                              }
                              className={`inline-flex shrink-0 items-center gap-1 rounded px-2.5 py-1 text-[10px] font-bold transition ${
                                isEffectActive
                                  ? 'border border-emerald-500/50 bg-emerald-600/20 text-emerald-300 hover:bg-rose-600/20 hover:text-rose-300'
                                  : 'bg-purple-600 text-white hover:bg-purple-500'
                              }`}
                            >
                              <Zap className="h-3 w-3" />
                              {isEffectActive ? 'Ativo' : 'Ativar'}
                            </button>
                          )}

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

                        {/* Rolagens rápidas Normal / Discente / Verdadeiro (somente rituais de dano direto ou cura) */}
                        {!rit.name.toLowerCase().includes('amaldiçoar arma') &&
                          (rit.normalRoll ||
                            rit.discenteRoll ||
                            rit.verdadeiroRoll) && (
                            <div className="mt-2.5 flex flex-wrap gap-5 pl-6 text-xs">
                              {rit.normalRoll && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleRollRitual(
                                      rit,
                                      'normal',
                                      rit.normalRoll
                                    )
                                  }
                                  title={
                                    localSheet.autoConsumeRitualPe
                                      ? `Rolar Normal (${rit.normalRoll}) · Consome ${getRitualCastCost(rit, 'normal')} ${ruleFlags.useDetermination ? 'PD' : 'PE'}`
                                      : `Rolar Normal (${rit.normalRoll})`
                                  }
                                  className="text-left hover:text-purple-300"
                                >
                                  <div className="text-[10px] font-bold uppercase text-zinc-400">
                                    Normal
                                    {localSheet.autoConsumeRitualPe && (
                                      <span className="ml-1 text-purple-300">
                                        ({getRitualCastCost(rit, 'normal')}{' '}
                                        {ruleFlags.useDetermination ? 'PD' : 'PE'})
                                      </span>
                                    )}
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
                                    handleRollRitual(
                                      rit,
                                      'discente',
                                      rit.discenteRoll
                                    )
                                  }
                                  title={
                                    localSheet.autoConsumeRitualPe
                                      ? `Rolar Discente (${rit.discenteRoll}) · Consome ${getRitualCastCost(rit, 'discente')} ${ruleFlags.useDetermination ? 'PD' : 'PE'}`
                                      : `Rolar Discente (${rit.discenteRoll})`
                                  }
                                  className="text-left hover:text-purple-300"
                                >
                                  <div className="text-[10px] font-bold uppercase text-zinc-400">
                                    Discente
                                    {localSheet.autoConsumeRitualPe && (
                                      <span className="ml-1 text-purple-300">
                                        ({getRitualCastCost(rit, 'discente')}{' '}
                                        {ruleFlags.useDetermination ? 'PD' : 'PE'})
                                      </span>
                                    )}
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
                                    handleRollRitual(
                                      rit,
                                      'verdadeiro',
                                      rit.verdadeiroRoll
                                    )
                                  }
                                  title={
                                    localSheet.autoConsumeRitualPe
                                      ? `Rolar Verdadeiro (${rit.verdadeiroRoll}) · Consome ${getRitualCastCost(rit, 'verdadeiro')} ${ruleFlags.useDetermination ? 'PD' : 'PE'}`
                                      : `Rolar Verdadeiro (${rit.verdadeiroRoll})`
                                  }
                                  className="text-left hover:text-purple-300"
                                >
                                  <div className="text-[10px] font-bold uppercase text-zinc-400">
                                    Verdadeiro
                                    {localSheet.autoConsumeRitualPe && (
                                      <span className="ml-1 text-purple-300">
                                        ({getRitualCastCost(rit, 'verdadeiro')}{' '}
                                        {ruleFlags.useDetermination ? 'PD' : 'PE'})
                                      </span>
                                    )}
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
                          {/* Tags no mobile dentro da descrição recolhida */}
                          <div className="flex flex-wrap items-center gap-1.5 sm:hidden">
                            <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase text-purple-300">
                              {abbreviateElement(rit.element)} {rit.circle}º Circ.
                            </span>
                            <SourceBadge source={rit.source} />
                          </div>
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
                          {rit.discente &&
                            (() => {
                              const { prefix, body } = splitRitualEnhancement(
                                'Discente',
                                rit.discente,
                                rit.discenteCost,
                                ruleFlags.useDetermination
                              );
                              return (
                                <p className="whitespace-pre-line leading-relaxed text-zinc-200">
                                  <strong className="font-bold text-purple-400">
                                    {prefix}
                                  </strong>{' '}
                                  {body}
                                </p>
                              );
                            })()}
                          {rit.verdadeiro &&
                            (() => {
                              const { prefix, body } = splitRitualEnhancement(
                                'Verdadeiro',
                                rit.verdadeiro,
                                rit.verdadeiroCost,
                                ruleFlags.useDetermination
                              );
                              return (
                                <p className="whitespace-pre-line leading-relaxed text-zinc-200">
                                  <strong className="font-bold text-purple-400">
                                    {prefix}
                                  </strong>{' '}
                                  {body}
                                </p>
                              );
                            })()}
                          {!readOnly && (
                            <div className="flex items-center justify-between pt-1">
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
                                className="text-xs font-semibold text-rose-400 hover:underline"
                              >
                                Remover
                              </button>
                              <button
                                type="button"
                                onClick={() => openRitualEditor(rit)}
                                className="text-xs font-semibold text-emerald-400 hover:underline"
                              >
                                Editar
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
                <div className="relative flex min-w-0 flex-1 items-center rounded-lg border border-zinc-700 bg-[#18181c] focus-within:border-purple-500">
                  <Search className="pointer-events-none ml-3 h-4 w-4 shrink-0 text-zinc-500" />
                  <input
                    type="text"
                    value={itemFilter}
                    onChange={(e) => setItemFilter(e.target.value)}
                    placeholder="Buscar item"
                    className="min-w-0 w-full flex-1 bg-transparent px-2.5 py-2 text-xs text-white placeholder-zinc-500 outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setItemFilterOpen((v) => !v)}
                    title="Filtrar por tipo de item"
                    className={`mr-1.5 shrink-0 rounded-md p-1.5 transition ${
                      itemFilterOpen || itemTypeFilter
                        ? 'border border-purple-500/60 bg-purple-600/20 text-purple-300'
                        : 'text-zinc-400 sm:hover:bg-zinc-800 sm:hover:text-zinc-200'
                    }`}
                  >
                    <Filter className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setItemSort((s) =>
                      s === 'none' ? 'asc' : s === 'asc' ? 'desc' : 'none'
                    )
                  }
                  title={
                    itemSort === 'asc'
                      ? 'Ordenado A–Z (clique para Z–A)'
                      : itemSort === 'desc'
                        ? 'Ordenado Z–A (clique para ordem padrão)'
                        : 'Ordenar A–Z'
                  }
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition ${
                    itemSort !== 'none'
                      ? 'border-purple-500 bg-purple-600/20 text-purple-300'
                      : 'border-zinc-700 bg-[#18181c] text-zinc-300 hover:border-purple-500'
                  }`}
                >
                  {itemSort === 'desc' ? (
                    <ArrowUpZA className="h-4 w-4" />
                  ) : (
                    <ArrowDownAZ className="h-4 w-4" />
                  )}
                </button>

                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setShowEquipCatalog(true)}
                    className="h-9 shrink-0 rounded-lg bg-purple-600 px-3.5 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    Adicionar
                  </button>
                )}
              </div>

              {itemFilterOpen && (
                <div className="space-y-2 rounded-lg border border-zinc-800 bg-[#18181c] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Tipo de Item
                    </span>
                    {itemTypeFilter && (
                      <button
                        type="button"
                        onClick={() => setItemTypeFilter('')}
                        className="text-[10px] font-bold text-purple-300 hover:underline"
                      >
                        Limpar
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                    {(
                      [
                        'Arma',
                        'Munição',
                        'Proteção',
                        'Geral',
                        'Item Paranormal',
                        'Item Amaldiçoado',
                      ] as AgentInventoryItem['type'][]
                    ).map((t) => {
                      const active = itemTypeFilter === t;
                      return (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setItemTypeFilter(active ? '' : t)}
                          className={`rounded-lg border px-2 py-1.5 text-center text-xs font-bold transition ${
                            active
                              ? 'border-purple-500 bg-purple-600/20 text-white'
                              : 'border-zinc-800 bg-[#141418] text-zinc-300 hover:border-zinc-600'
                          }`}
                        >
                          {t}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Prestígio / Patente / Limites / Carga (recolhível) */}
              <div className="rounded-xl border border-zinc-800 bg-[#17171c] text-xs">
                <button
                  type="button"
                  onClick={() => setInventoryLimitsOpen((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {inventoryLimitsOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                    )}
                    <span className="truncate text-[11px] font-bold uppercase tracking-wider text-zinc-200">
                      Patente, Limites &amp; Carga
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono-code text-[11px] font-bold">
                    <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-300">
                      {localSheet.rank}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 ${
                        currentLoad > maxLoad
                          ? 'border-purple-500/70 bg-purple-600/10 text-purple-400'
                          : 'border-zinc-700 bg-zinc-900 text-zinc-200'
                      }`}
                    >
                      {currentLoad}/{maxLoad}
                    </span>
                  </div>
                </button>

                {inventoryLimitsOpen && (
                  <div className="space-y-2.5 border-t border-zinc-800 p-3">
                    <div className="grid grid-cols-12 items-center gap-2">
                      <span className="col-span-4 text-[10px] font-bold uppercase text-zinc-400">
                        Prestígio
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
                        className="col-span-4 rounded border border-zinc-600 bg-zinc-900 px-1.5 py-1 font-bold text-white outline-none"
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
                        Limite (I–IV)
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
                                ? 'border-purple-500/70 bg-purple-600/10 text-purple-400'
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
                        className="col-span-3 rounded border border-zinc-600 bg-zinc-900 px-1.5 py-1 font-bold text-white outline-none"
                      >
                        {(
                          ['Baixo', 'Médio', 'Alto', 'Ilimitado'] as CreditLimit[]
                        ).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <span className="col-span-3 text-right text-[10px] font-bold uppercase text-zinc-400">
                        Carga Máx.
                      </span>
                      <div
                        className={`font-mono-code col-span-3 rounded border py-1 text-center font-bold ${
                          currentLoad > maxLoad
                            ? 'border-purple-500/70 bg-purple-600/10 text-purple-400'
                            : 'border-zinc-600 bg-zinc-900 text-white'
                        }`}
                      >
                        {currentLoad} / {maxLoad}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                {(() => {
                  const list = localSheet.inventory.filter((it) => {
                    if (
                      itemFilter.trim() &&
                      !it.name
                        .toLowerCase()
                        .includes(itemFilter.trim().toLowerCase())
                    ) {
                      return false;
                    }
                    if (itemTypeFilter && it.type !== itemTypeFilter) {
                      return false;
                    }
                    return true;
                  });
                  if (itemSort === 'asc') {
                    list.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
                  } else if (itemSort === 'desc') {
                    list.sort((a, b) => b.name.localeCompare(a.name, 'pt-BR'));
                  }
                  return list;
                })().map((it) => {
                    const open = expandedItemId === it.id;
                    const effSpaces = getEffectiveItemSpaces(it);
                    const effDef = getItemDefenseBonus(it);
                    const isWeapon = it.type === 'Arma';
                    const weaponStats = isWeapon
                      ? computeWeaponCombatStats(it)
                      : null;
                    const subtitle = formatItemSubtitle(it);
                    const mods = it.appliedMods ?? [];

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
                            {it.imageUrl && (
                              <img
                                src={it.imageUrl}
                                alt={it.name}
                                className="h-9 w-9 shrink-0 rounded border border-zinc-700 object-cover"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="truncate text-sm font-bold text-white">
                                  {it.name}
                                </span>
                                <SourceBadge source={it.source} />
                                {mods.length > 0 && (
                                  <span className="rounded bg-purple-600/20 px-1.5 py-0.5 text-[9px] font-bold text-purple-300">
                                    +{mods.length}{' '}
                                    {mods.length === 1
                                      ? 'melhoria'
                                      : 'melhorias'}
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-zinc-400">
                                {isWeapon && weaponStats ? (
                                  <>
                                    <span>
                                      <strong className="text-purple-400">
                                        Dano:
                                      </strong>{' '}
                                      <span className="text-zinc-200">
                                        {weaponStats.effectiveSecondary
                                          ? `${weaponStats.effectiveDamage}/${weaponStats.effectiveSecondary}`
                                          : weaponStats.effectiveDamage}
                                        {weaponStats.extraDamages.length > 0 && (
                                          <span className="ml-1 text-rose-300">
                                            {weaponStats.extraDamages
                                              .map((e) => `+${e.formula} ${e.type}`)
                                              .join(' ')}
                                          </span>
                                        )}
                                      </span>
                                    </span>
                                    <span>
                                      <strong className="text-purple-400">
                                        Crítico:
                                      </strong>{' '}
                                      <span className="text-zinc-200">
                                        {weaponStats.crit.display}
                                      </span>
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    {effDef > 0 && (
                                      <span>
                                        <strong className="text-purple-400">
                                          Defesa:
                                        </strong>{' '}
                                        <span className="text-zinc-200">
                                          +{effDef}
                                        </span>
                                      </span>
                                    )}
                                    {it.skillBonusTarget && (
                                      <span>
                                        <strong className="text-purple-400">
                                          Perícia:
                                        </strong>{' '}
                                        <span className="text-zinc-200">
                                          {localSheet.skills.find(
                                            (s) => s.id === it.skillBonusTarget
                                          )?.name ?? it.skillBonusTarget}
                                          {(it.skillBonusValue ?? 0) > 0
                                            ? ` (+${it.skillBonusValue})`
                                            : ''}
                                        </span>
                                      </span>
                                    )}
                                    <span>
                                      <strong className="text-purple-400">
                                        Categoria:
                                      </strong>{' '}
                                      <span className="text-zinc-200">
                                        {it.category}
                                      </span>
                                    </span>
                                    <span>
                                      <strong className="text-purple-400">
                                        Espaços:
                                      </strong>{' '}
                                      <span className="text-zinc-200">
                                        {effSpaces}
                                      </span>
                                    </span>
                                  </>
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
                            title={
                              it.equipped
                                ? isWeapon
                                  ? 'Equipada (aparece na aba Combate)'
                                  : 'Equipado'
                                : isWeapon
                                  ? 'Clique para equipar e mostrar em Combate'
                                  : 'Não equipado'
                            }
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
                          <div className="space-y-3 border-t border-purple-500/30 px-3.5 py-3 text-xs text-zinc-300">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div className="space-y-1">
                                {subtitle && (
                                  <div className="text-xs font-bold text-zinc-200">
                                    {subtitle}
                                  </div>
                                )}
                                <div>
                                  <strong className="text-purple-400">
                                    Categoria:
                                  </strong>{' '}
                                  <span className="text-zinc-100">
                                    {it.category}
                                  </span>
                                </div>
                                {isWeapon && it.damageType ? (
                                  <div>
                                    <strong className="text-purple-400">
                                      Tipo:
                                    </strong>{' '}
                                    <span className="text-zinc-100">
                                      {formatDamageType(it.damageType)}
                                    </span>
                                  </div>
                                ) : (
                                  <div>
                                    <strong className="text-purple-400">
                                      Tipo:
                                    </strong>{' '}
                                    <span className="text-zinc-100">
                                      {it.type}
                                    </span>
                                  </div>
                                )}
                                {it.range && (
                                  <div>
                                    <strong className="text-purple-400">
                                      Alcance:
                                    </strong>{' '}
                                    <span className="text-zinc-100">
                                      {it.range}
                                    </span>
                                  </div>
                                )}
                                {effDef > 0 && (
                                  <div>
                                    <strong className="text-purple-400">
                                      Defesa:
                                    </strong>{' '}
                                    <span className="text-zinc-100">
                                      +{effDef}
                                    </span>
                                  </div>
                                )}
                                <div>
                                  <strong className="text-purple-400">
                                    Espaços:
                                  </strong>{' '}
                                  <span className="text-zinc-100">
                                    {effSpaces}
                                  </span>
                                </div>
                                {it.skillBonusTarget && (
                                  <div>
                                    <strong className="text-purple-400">
                                      Perícia vinculada:
                                    </strong>{' '}
                                    <span className="text-zinc-100">
                                      {localSheet.skills.find(
                                        (s) => s.id === it.skillBonusTarget
                                      )?.name ?? it.skillBonusTarget}
                                      {(it.skillBonusValue ?? 0) > 0
                                        ? ` (+${it.skillBonusValue} quando equipado)`
                                        : ' (Kit)'}
                                    </span>
                                  </div>
                                )}
                                {it.secondarySkillBonusTarget && (
                                  <div>
                                    <strong className="text-purple-400">
                                      2ª Perícia (Função Adicional):
                                    </strong>{' '}
                                    <span className="text-zinc-100">
                                      {localSheet.skills.find(
                                        (s) =>
                                          s.id === it.secondarySkillBonusTarget
                                      )?.name ?? it.secondarySkillBonusTarget}
                                      {(it.secondarySkillBonusValue ?? 0) > 0
                                        ? ` (+${it.secondarySkillBonusValue} quando equipado)`
                                        : ''}
                                    </span>
                                  </div>
                                )}
                              </div>

                              {it.imageUrl && (
                                <img
                                  src={it.imageUrl}
                                  alt={it.name}
                                  className="h-20 w-20 shrink-0 rounded-lg border border-zinc-700 object-cover"
                                />
                              )}
                            </div>

                            {mods.length > 0 && (
                              <div className="space-y-1.5">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                  Melhorias
                                </div>
                                {mods.map((m) => (
                                  <div
                                    key={m.id}
                                    className={`rounded border border-zinc-800 border-l-2 bg-zinc-900/60 px-2.5 py-2 ${
                                      m.active === false
                                        ? 'border-l-zinc-600 opacity-60'
                                        : 'border-l-purple-500'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="font-bold text-white">
                                        {m.name}
                                      </span>
                                      <span className="text-[10px] text-zinc-400">
                                        {m.kind === 'maldicao'
                                          ? `Maldição${m.element ? ` · ${m.element}` : ''}`
                                          : 'Modificação'}
                                      </span>
                                    </div>
                                    <p className="mt-1 whitespace-pre-line text-[11px] leading-relaxed text-zinc-300">
                                      {m.description}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}

                            {it.description && (
                              <p className="whitespace-pre-line leading-relaxed text-zinc-200">
                                {it.description}
                              </p>
                            )}

                            {!readOnly && (
                              <div className="flex items-center justify-between pt-1">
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
                                  className="text-xs font-semibold text-rose-400 hover:underline"
                                >
                                  Remover
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openItemEditor(it)}
                                  className="text-xs font-semibold text-emerald-400 hover:underline"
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

      {/* Aviso de PE/PD insuficiente (zerado com permissão) */}
      {peWarning && (
        <div className="fixed left-1/2 top-4 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-lg border border-amber-500/70 bg-amber-950/95 px-4 py-2.5 text-xs font-bold text-amber-200 shadow-2xl">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{peWarning}</span>
          <button
            type="button"
            onClick={() => setPeWarning(null)}
            className="ml-1 rounded p-0.5 text-amber-300 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Toast flutuante de Rolagem de Dados */}
      {rollToast && (
        <div className="fixed bottom-16 right-3 z-50 w-72 rounded-xl border border-purple-500/50 bg-[#16161c]/95 p-4 shadow-2xl backdrop-blur-md lg:bottom-5 lg:right-5">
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
          onCreateCustom={() => {
            setShowRitualCatalog(false);
            handleAddBlankRitual();
          }}
          onClose={() => setShowRitualCatalog(false)}
        />
      )}
      {showAbilityCatalog && (
        <AbilityCatalogModal
          defaultClassName={localSheet.className}
          onAdd={handleAddCatalogAbility}
          onCreateCustom={() => {
            setShowAbilityCatalog(false);
            handleAddBlankAbility();
          }}
          onClose={() => setShowAbilityCatalog(false)}
        />
      )}
      {showEquipCatalog && (
        <EquipmentCatalogModal
          onAddItem={handleAddCatalogEquip}
          onCreateCustom={() => {
            setShowEquipCatalog(false);
            handleAddBlankItem();
          }}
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
                  updateSheet((p) => {
                    const exists = p.abilities.some(
                      (a) => a.id === editingAbility.id
                    );
                    const saved: AgentAbility = {
                      ...editingAbility,
                      name: editingAbility.name.trim(),
                    };
                    return {
                      ...p,
                      abilities: exists
                        ? p.abilities.map((a) =>
                            a.id === saved.id ? saved : a
                          )
                        : [...p.abilities, saved],
                    };
                  });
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

      {/* Modal Editar Item (estilo CRIS) */}
      {editingItem && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) {
              setEditingItem(null);
              setShowModCatalog(false);
            }
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
        >
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#18181c] shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
              <h3 className="text-base font-bold text-white">Editar Item</h3>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setShowModCatalog(false);
                }}
                className="rounded p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-xs">
              {/* Nome + Tipo */}
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-7">
                  <label className="mb-1 block font-bold text-zinc-300">
                    Nome*
                  </label>
                  <input
                    type="text"
                    value={editingItem.name}
                    onChange={(e) =>
                      setEditingItem({ ...editingItem, name: e.target.value })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="mb-1 block font-bold text-zinc-300">
                    Tipo de Item
                  </label>
                  <select
                    value={editingItem.type}
                    onChange={(e) => {
                      const nextType = e.target
                        .value as AgentInventoryItem['type'];
                      setEditingItem({
                        ...editingItem,
                        type: nextType,
                      });
                      if (nextType === 'Arma') {
                        setEditingItemAsWeapon(true);
                      } else if (
                        nextType !== 'Item Amaldiçoado' &&
                        nextType !== 'Item Paranormal'
                      ) {
                        setEditingItemAsWeapon(false);
                      }
                    }}
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                  >
                    <option value="Arma">Arma</option>
                    <option value="Proteção">Proteção</option>
                    <option value="Munição">Munição</option>
                    <option value="Geral">Geral</option>
                    <option value="Item Paranormal">Item Paranormal</option>
                    <option value="Item Amaldiçoado">Item Amaldiçoado</option>
                  </select>
                </div>
              </div>

              {(editingItem.type === 'Item Amaldiçoado' ||
                editingItem.type === 'Item Paranormal') && (
                <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-xs text-zinc-200">
                  <input
                    type="checkbox"
                    checked={editingItemAsWeapon}
                    onChange={(e) => setEditingItemAsWeapon(e.target.checked)}
                    className="h-4 w-4 accent-purple-600"
                  />
                  <span className="font-bold">
                    Também funciona como Arma (habilita Dano, Crítico, Alcance e aparece em Combate)
                  </span>
                </label>
              )}

              {/* Campos específicos de Arma */}
              {(editingItem.type === 'Arma' || editingItemAsWeapon) && (
                <>
                  <div className="grid gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <label className="mb-1 block font-bold text-zinc-300">
                        Proficiência
                      </label>
                      <select
                        value={editingItem.proficiency ?? ''}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            proficiency: e.target.value || undefined,
                          })
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                      >
                        <option value="">—</option>
                        <option value="Simples">Armas Simples</option>
                        <option value="Tática">Armas Táticas</option>
                        <option value="Pesada">Armas Pesadas</option>
                      </select>
                    </div>
                    <div className="sm:col-span-8">
                      <label className="mb-1 block font-bold text-zinc-300">
                        Empunhadura / Subtipo
                      </label>
                      <select
                        value={editingItem.grip ?? ''}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            grip: e.target.value || undefined,
                          })
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                      >
                        <option value="">—</option>
                        <option value="Corpo a Corpo – Leves">
                          Corpo a Corpo – Leve
                        </option>
                        <option value="Corpo a Corpo – Uma Mão">
                          Corpo a Corpo – Uma Mão
                        </option>
                        <option value="Corpo a Corpo – Duas Mãos">
                          Corpo a Corpo – Duas Mãos
                        </option>
                        <option value="Armas de Arremesso">
                          Arma de Arremesso
                        </option>
                        <option value="Armas de Disparo – Uma Mão">
                          Arma de Disparo – Uma Mão
                        </option>
                        <option value="Armas de Disparo – Duas Mãos">
                          Arma de Disparo – Duas Mãos
                        </option>
                        <option value="Armas de Fogo – Leves">
                          Arma de Fogo – Leve
                        </option>
                        <option value="Armas de Fogo – Uma Mão">
                          Arma de Fogo – Uma Mão
                        </option>
                        <option value="Armas de Fogo – Duas Mãos">
                          Arma de Fogo – Duas Mãos
                        </option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block font-bold text-zinc-300">
                        Dano*
                      </label>
                      <input
                        type="text"
                        value={editingItem.damage ?? ''}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            damage: e.target.value,
                          })
                        }
                        placeholder="1d10"
                        className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-white outline-none focus:border-purple-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="mb-1 block font-bold text-zinc-300">
                        Dano sec.
                      </label>
                      <input
                        type="text"
                        value={editingItem.secondaryDamage ?? ''}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            secondaryDamage: e.target.value || undefined,
                          })
                        }
                        placeholder="1d8"
                        className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-white outline-none focus:border-purple-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        className="mb-1 block font-bold text-zinc-300"
                        title="Valor mínimo no d20 para acerto crítico (1 a 20)"
                      >
                        Crítico*
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        step={1}
                        min={1}
                        max={20}
                        value={editingItem.critThreshold ?? ''}
                        onKeyDown={(e) => {
                          if (['.', ',', 'e', 'E', '+', '-'].includes(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, '');
                          if (raw === '') {
                            setEditingItem({
                              ...editingItem,
                              critThreshold: undefined,
                            });
                            return;
                          }
                          const val = Math.min(20, Math.max(1, parseInt(raw, 10)));
                          const mult = editingItem.critMultiplier ?? 2;
                          setEditingItem({
                            ...editingItem,
                            critThreshold: val,
                            critical: `${val}/x${mult}`,
                          });
                        }}
                        onBlur={() => {
                          const val = Math.min(
                            20,
                            Math.max(1, Math.trunc(editingItem.critThreshold ?? 20))
                          );
                          const mult = editingItem.critMultiplier ?? 2;
                          setEditingItem({
                            ...editingItem,
                            critThreshold: val,
                            critical: `${val}/x${mult}`,
                          });
                        }}
                        className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-center text-white outline-none focus:border-purple-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        className="mb-1 block font-bold text-zinc-300"
                        title="Multiplicador de dados de dano no crítico (ex: 2 = x2, 3 = x3)"
                      >
                        Multiplicador*
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        step={1}
                        min={2}
                        max={10}
                        value={editingItem.critMultiplier ?? ''}
                        onKeyDown={(e) => {
                          if (['.', ',', 'e', 'E', '+', '-'].includes(e.key)) {
                            e.preventDefault();
                          }
                        }}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/\D/g, '');
                          if (raw === '') {
                            setEditingItem({
                              ...editingItem,
                              critMultiplier: undefined,
                            });
                            return;
                          }
                          const mult = Math.min(10, Math.max(1, parseInt(raw, 10)));
                          const thresh = editingItem.critThreshold ?? 20;
                          setEditingItem({
                            ...editingItem,
                            critMultiplier: mult,
                            critical: `${thresh}/x${mult}`,
                          });
                        }}
                        onBlur={() => {
                          const mult = Math.min(
                            10,
                            Math.max(2, Math.trunc(editingItem.critMultiplier ?? 2))
                          );
                          const thresh = editingItem.critThreshold ?? 20;
                          setEditingItem({
                            ...editingItem,
                            critMultiplier: mult,
                            critical: `${thresh}/x${mult}`,
                          });
                        }}
                        className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-center text-white outline-none focus:border-purple-500"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-4">
                      <label className="mb-1 block font-bold text-zinc-300">
                        Tipo de Dano
                      </label>
                      <select
                        value={formatDamageType(editingItem.damageType)}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            damageType: e.target.value || undefined,
                          })
                        }
                        className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                      >
                        <option value="">—</option>
                        {DAMAGE_TYPE_OPTIONS.map((dt) => (
                          <option key={dt} value={dt}>
                            {dt}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {/* Alcance / Defesa / Categoria / Espaços */}
              <div
                className={`grid gap-3 ${
                  (editingItem.type === 'Item Amaldiçoado' ||
                    editingItem.type === 'Item Paranormal') &&
                  editingItemAsWeapon
                    ? 'grid-cols-2 sm:grid-cols-4'
                    : 'grid-cols-3'
                }`}
              >
                {(editingItem.type === 'Arma' || editingItemAsWeapon) && (
                  <div>
                    <label className="mb-1 block font-bold text-zinc-300">
                      Alcance
                    </label>
                    <select
                      value={editingItem.range ?? ''}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          range: e.target.value || undefined,
                        })
                      }
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                    >
                      <option value="">— (Corpo a Corpo)</option>
                      <option value="Curto">Curto</option>
                      <option value="Médio">Médio</option>
                      <option value="Longo">Longo</option>
                      <option value="Extremo">Extremo</option>
                    </select>
                  </div>
                )}
                {editingItem.type !== 'Arma' && (
                  <div>
                    <label className="mb-1 block font-bold text-zinc-300">
                      {editingItem.type === 'Proteção'
                        ? 'Defesa (+X)'
                        : 'Defesa (opcional)'}
                    </label>
                    <input
                      type="number"
                      value={editingItem.defenseBonus ?? 0}
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          defenseBonus: Number(e.target.value) || 0,
                        })
                      }
                      className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                    />
                  </div>
                )}

                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Categoria
                  </label>
                  <select
                    value={editingItem.category}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        category: e.target
                          .value as AgentInventoryItem['category'],
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                  >
                    {ITEM_CATEGORY_ORDER.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Espaços*
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={editingItem.spaces}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        spaces: Number(e.target.value) || 0,
                      })
                    }
                    title="Aceita frações (0.5) ou negativos (-2 para mochila)"
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                  />
                </div>
              </div>

              {/* Perícia Vinculada (Vestimenta, Utensílio, Kit de Perícia, Função Adicional) */}
              {itemSupportsSkillBonus(editingItem) && (
                <div className="space-y-2.5 rounded-lg border border-zinc-800 bg-[#141418] p-3">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                    Perícia Vinculada (ativa ao equipar)
                  </div>
                  <div className="grid grid-cols-12 items-end gap-2.5">
                    <div className="col-span-8">
                      <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                        Perícia
                      </label>
                      <CompactSelect
                        value={editingItem.skillBonusTarget ?? ''}
                        onChange={(val) =>
                          setEditingItem({
                            ...editingItem,
                            skillBonusTarget: val || undefined,
                          })
                        }
                        options={[
                          { value: '', label: 'Nenhuma' },
                          ...localSheet.skills.map((s) => ({
                            value: s.id,
                            label: s.name,
                          })),
                        ]}
                        buttonClassName="w-full justify-between rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="mb-1 block text-[11px] font-bold text-zinc-400">
                        Bônus (+)
                      </label>
                      <input
                        type="number"
                        step={1}
                        min={0}
                        max={20}
                        value={editingItem.skillBonusValue ?? 0}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            skillBonusValue: Math.max(
                              0,
                              Math.trunc(Number(e.target.value) || 0)
                            ),
                          })
                        }
                        className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-center text-white outline-none focus:border-purple-500"
                      />
                    </div>
                  </div>

                  {(editingItem.appliedMods ?? []).some(
                    (m) =>
                      m.active !== false &&
                      (m.name.toLowerCase().includes('função adicional') ||
                        m.name.toLowerCase().includes('funcao adicional'))
                  ) && (
                    <div className="grid grid-cols-12 items-end gap-2.5 border-t border-zinc-800 pt-2.5">
                      <div className="col-span-8">
                        <label className="mb-1 block text-[11px] font-bold text-purple-300">
                          2ª Perícia (Função Adicional)
                        </label>
                        <CompactSelect
                          value={editingItem.secondarySkillBonusTarget ?? ''}
                          onChange={(val) =>
                            setEditingItem({
                              ...editingItem,
                              secondarySkillBonusTarget: val || undefined,
                            })
                          }
                          options={[
                            { value: '', label: 'Nenhuma' },
                            ...localSheet.skills.map((s) => ({
                              value: s.id,
                              label: s.name,
                            })),
                          ]}
                          buttonClassName="w-full justify-between rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white"
                        />
                      </div>
                      <div className="col-span-4">
                        <label className="mb-1 block text-[11px] font-bold text-purple-300">
                          Bônus (+)
                        </label>
                        <input
                          type="number"
                          step={1}
                          min={0}
                          max={20}
                          value={editingItem.secondarySkillBonusValue ?? 2}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              secondarySkillBonusValue: Math.max(
                                0,
                                Math.trunc(Number(e.target.value) || 0)
                              ),
                            })
                          }
                          className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-2 text-center text-white outline-none focus:border-purple-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Melhorias (Modificações e Maldições) */}
              <div className="space-y-2.5 border-t border-zinc-800 pt-3">
                {editingItem.name.toLowerCase().includes('soqueira') && (
                  <div className="rounded-lg border border-purple-500/40 bg-purple-600/10 px-3 py-2 text-[11px] text-purple-200">
                    <strong>Regra (OPp76):</strong> A Soqueira fornece{' '}
                    <strong>+1 em rolagens de dano desarmado</strong> (dano letal) e
                    pode receber <strong>modificações e maldições de armas corpo a corpo</strong>,
                    aplicando seus efeitos automaticamente no{' '}
                    <strong>Ataque Desarmado</strong> quando equipada.
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-white">
                    Melhorias
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowModCatalog(true)}
                    className="rounded bg-purple-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    Adicionar
                  </button>
                </div>

                {(editingItem.appliedMods ?? []).length === 0 ? (
                  <p className="rounded-lg border border-dashed border-zinc-700 py-3 text-center text-[11px] text-zinc-500">
                    Nenhuma modificação ou maldição aplicada a este item.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(editingItem.appliedMods ?? []).map((mod) => {
                      const isActive = mod.active !== false;
                      return (
                        <div
                          key={mod.id}
                          className={`rounded-lg border border-zinc-800 border-l-2 bg-[#141418] p-3 ${
                            isActive
                              ? 'border-l-purple-500'
                              : 'border-l-zinc-600 opacity-70'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-sm font-bold text-white">
                                  {mod.name}
                                </span>
                                <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                                  {mod.kind === 'maldicao'
                                    ? `Maldição${mod.element ? ` · ${mod.element}` : ''}`
                                    : 'Modificação'}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleModActiveOnEditingItem(mod.id)
                              }
                              title={
                                isActive
                                  ? 'Automação da melhoria ativa (clique para desativar)'
                                  : 'Automação da melhoria desativada (clique para ativar)'
                              }
                              className={`rounded p-1 transition ${
                                isActive
                                  ? 'text-purple-400 hover:bg-purple-600/20'
                                  : 'text-zinc-500 hover:bg-zinc-800'
                              }`}
                            >
                              <Cpu className="h-4 w-4" />
                            </button>
                          </div>

                          <p className="mt-1.5 whitespace-pre-line text-[11px] leading-relaxed text-zinc-300">
                            {mod.description}
                          </p>

                          <div className="mt-2 flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveModFromEditingItem(mod.id)
                              }
                              className="rounded bg-rose-600/20 px-2.5 py-1 text-[11px] font-bold text-rose-300 hover:bg-rose-600/35"
                            >
                              Remover
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Imagem do Item */}
              <div className="space-y-2 border-t border-zinc-800 pt-3">
                <label className="block font-bold text-zinc-300">Imagem</label>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex h-20 w-20 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed border-zinc-600 bg-zinc-900 transition hover:border-purple-500">
                    {editingItem.imageUrl ? (
                      <img
                        src={editingItem.imageUrl}
                        alt={editingItem.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImagePlus className="h-6 w-6 text-zinc-500" />
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await compressImageToDataUrl(file);
                          setEditingItem((prev) =>
                            prev ? { ...prev, imageUrl: dataUrl } : prev
                          );
                        } catch {
                          // ignora erro de leitura
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <input
                      type="url"
                      value={
                        editingItem.imageUrl?.startsWith('data:')
                          ? ''
                          : (editingItem.imageUrl ?? '')
                      }
                      onChange={(e) =>
                        setEditingItem({
                          ...editingItem,
                          imageUrl: e.target.value || undefined,
                        })
                      }
                      placeholder="Clique no quadro para subir ou cole uma URL (https://...)"
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-white outline-none focus:border-purple-500"
                    />
                    {editingItem.imageUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setEditingItem({ ...editingItem, imageUrl: undefined })
                        }
                        className="text-[11px] font-semibold text-rose-400 hover:underline"
                      >
                        Remover imagem
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Descrição */}
              <div>
                <label className="mb-1 block font-bold text-zinc-300">
                  Descrição
                </label>
                <textarea
                  rows={4}
                  value={editingItem.description}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      description: e.target.value,
                    })
                  }
                  placeholder="Descrição detalhada do item..."
                  className="w-full resize-y rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-200 outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-zinc-800 px-5 py-3">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setShowModCatalog(false);
                }}
                className="rounded px-4 py-2 text-xs font-bold text-zinc-300 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!editingItem.name.trim()}
                onClick={() => {
                  const isWeaponItem =
                    editingItem.type === 'Arma' || editingItemAsWeapon;
                  const thresh = isWeaponItem
                    ? Math.min(
                        20,
                        Math.max(1, Math.trunc(editingItem.critThreshold ?? 20))
                      )
                    : editingItem.critThreshold;
                  const mult = isWeaponItem
                    ? Math.min(
                        10,
                        Math.max(2, Math.trunc(editingItem.critMultiplier ?? 2))
                      )
                    : editingItem.critMultiplier;
                  const saved: AgentInventoryItem = {
                    ...editingItem,
                    name: editingItem.name.trim(),
                    critThreshold: thresh,
                    critMultiplier: mult,
                    critical:
                      isWeaponItem && thresh && mult
                        ? `${thresh}/x${mult}`
                        : editingItem.critical,
                  };
                  updateSheet((p) => {
                    const exists = p.inventory.some((it) => it.id === saved.id);
                    return {
                      ...p,
                      inventory: exists
                        ? p.inventory.map((it) =>
                            it.id === saved.id ? saved : it
                          )
                        : [...p.inventory, saved],
                    };
                  });
                  setEditingItem(null);
                  setShowModCatalog(false);
                }}
                className="rounded bg-purple-600 px-5 py-2 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-50"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Melhorias para Itens (Modificações e Maldições) */}
      {editingItem && showModCatalog && (
        <ItemModificationsModal
          itemType={
            editingItem.type === 'Arma' || editingItemAsWeapon
              ? 'Arma'
              : editingItem.type
          }
          itemGrip={editingItem.grip}
          itemName={editingItem.name}
          onClose={() => setShowModCatalog(false)}
          onAddMod={handleAddModToEditingItem}
        />
      )}

      {/* Modal Novo Ataque */}
      {editingAttack && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditingAttack(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-lg rounded-xl border border-zinc-800 bg-[#18181c] p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
              <h3 className="text-base font-bold text-white">Novo Ataque</h3>
              <button
                type="button"
                onClick={() => setEditingAttack(null)}
                className="rounded p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Nome*
                  </label>
                  <input
                    type="text"
                    value={editingAttack.name}
                    onChange={(e) =>
                      setEditingAttack({ ...editingAttack, name: e.target.value })
                    }
                    placeholder="Ex: Golpe Especial"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Perícia
                  </label>
                  <select
                    value={editingAttack.skillId}
                    onChange={(e) =>
                      setEditingAttack({
                        ...editingAttack,
                        skillId: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                  >
                    <option value="luta">Luta</option>
                    <option value="pontaria">Pontaria</option>
                    <option value="ocultismo">Ocultismo</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Dano*
                  </label>
                  <input
                    type="text"
                    value={editingAttack.damage}
                    onChange={(e) =>
                      setEditingAttack({
                        ...editingAttack,
                        damage: e.target.value,
                      })
                    }
                    placeholder="1d8"
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Crítico*
                  </label>
                  <input
                    type="text"
                    value={editingAttack.critical}
                    onChange={(e) =>
                      setEditingAttack({
                        ...editingAttack,
                        critical: e.target.value,
                      })
                    }
                    placeholder="20/x2"
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Bônus Atq
                  </label>
                  <input
                    type="number"
                    value={editingAttack.attackBonus}
                    onChange={(e) =>
                      setEditingAttack({
                        ...editingAttack,
                        attackBonus: Number(e.target.value) || 0,
                      })
                    }
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-center text-white outline-none focus:border-purple-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-zinc-300">
                  Observações
                </label>
                <textarea
                  rows={3}
                  value={editingAttack.notes}
                  onChange={(e) =>
                    setEditingAttack({ ...editingAttack, notes: e.target.value })
                  }
                  placeholder="Efeitos especiais, alcance, condições..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-200 outline-none focus:border-purple-500"
                />
              </div>
            </div>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAttack(null)}
                className="rounded border border-zinc-700 px-4 py-2 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!editingAttack.name.trim()}
                onClick={() => {
                  const saved = {
                    ...editingAttack,
                    name: editingAttack.name.trim(),
                  };
                  updateSheet((p) => ({
                    ...p,
                    attacks: [...p.attacks, saved],
                  }));
                  setEditingAttack(null);
                }}
                className="rounded bg-purple-600 px-5 py-2 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-50"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Novo / Editar Ritual */}
      {editingRitual && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setEditingRitual(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-4"
        >
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#18181c] shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
              <h3 className="text-base font-bold text-white">
                {localSheet.rituals.some((r) => r.id === editingRitual.id)
                  ? 'Editar Ritual'
                  : 'Novo Ritual'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingRitual(null)}
                className="rounded p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="mb-1 block font-bold text-zinc-300">
                    Nome*
                  </label>
                  <input
                    type="text"
                    value={editingRitual.name}
                    onChange={(e) =>
                      setEditingRitual({ ...editingRitual, name: e.target.value })
                    }
                    placeholder="Nome do ritual"
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block font-bold text-zinc-300">
                    Elemento
                  </label>
                  <select
                    value={editingRitual.element}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        element: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                  >
                    <option value="Conhecimento">Conhecimento</option>
                    <option value="Energia">Energia</option>
                    <option value="Morte">Morte</option>
                    <option value="Sangue">Sangue</option>
                    <option value="Medo">Medo</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-bold text-zinc-300">
                    Círculo
                  </label>
                  <select
                    value={editingRitual.circle}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        circle: Number(e.target.value) || 1,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                  >
                    {[1, 2, 3, 4].map((c) => (
                      <option key={c} value={c}>
                        {c}º
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Execução
                  </label>
                  <input
                    type="text"
                    value={editingRitual.execution}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        execution: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Alcance
                  </label>
                  <input
                    type="text"
                    value={editingRitual.range}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        range: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Alvo
                  </label>
                  <input
                    type="text"
                    value={editingRitual.target}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        target: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Duração
                  </label>
                  <input
                    type="text"
                    value={editingRitual.duration}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        duration: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Rolagem Normal
                  </label>
                  <input
                    type="text"
                    value={editingRitual.normalRoll}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        normalRoll: e.target.value,
                      })
                    }
                    placeholder="ex: 3d6 (opcional)"
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Rolagem Discente
                  </label>
                  <input
                    type="text"
                    value={editingRitual.discenteRoll}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        discenteRoll: e.target.value,
                      })
                    }
                    placeholder="opcional"
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-bold text-zinc-300">
                    Rolagem Verdadeiro
                  </label>
                  <input
                    type="text"
                    value={editingRitual.verdadeiroRoll}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        verdadeiroRoll: e.target.value,
                      })
                    }
                    placeholder="opcional"
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block font-bold text-zinc-300">
                  Descrição
                </label>
                <textarea
                  rows={4}
                  value={editingRitual.description}
                  onChange={(e) =>
                    setEditingRitual({
                      ...editingRitual,
                      description: e.target.value,
                    })
                  }
                  placeholder="Efeito do ritual..."
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-zinc-200 outline-none focus:border-purple-500"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-zinc-300">
                      Discente (opcional)
                    </label>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-bold text-zinc-400">
                        Custo +{ruleFlags.useDetermination ? 'PD' : 'PE'}:
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={1}
                        value={editingRitual.discenteCost ?? ''}
                        onChange={(e) =>
                          setEditingRitual({
                            ...editingRitual,
                            discenteCost:
                              e.target.value === ''
                                ? undefined
                                : Math.max(0, Math.trunc(Number(e.target.value) || 0)),
                          })
                        }
                        placeholder="2"
                        className="font-mono-code w-12 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-center text-xs text-white outline-none focus:border-purple-500"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={editingRitual.discente}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        discente: e.target.value,
                      })
                    }
                    placeholder="Descrição do efeito Discente..."
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-zinc-200 outline-none focus:border-purple-500"
                  />
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-zinc-300">
                      Verdadeiro (opcional)
                    </label>
                    <div className="flex items-center gap-1">
                      <span className="text-[10px] font-bold text-zinc-400">
                        Custo +{ruleFlags.useDetermination ? 'PD' : 'PE'}:
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={1}
                        value={editingRitual.verdadeiroCost ?? ''}
                        onChange={(e) =>
                          setEditingRitual({
                            ...editingRitual,
                            verdadeiroCost:
                              e.target.value === ''
                                ? undefined
                                : Math.max(0, Math.trunc(Number(e.target.value) || 0)),
                          })
                        }
                        placeholder="5"
                        className="font-mono-code w-12 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-center text-xs text-white outline-none focus:border-purple-500"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={editingRitual.verdadeiro}
                    onChange={(e) =>
                      setEditingRitual({
                        ...editingRitual,
                        verdadeiro: e.target.value,
                      })
                    }
                    placeholder="Descrição do efeito Verdadeiro..."
                    className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-zinc-200 outline-none focus:border-purple-500"
                  />
                </div>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-zinc-800 px-5 py-3">
              <button
                type="button"
                onClick={() => setEditingRitual(null)}
                className="rounded px-4 py-2 text-xs font-bold text-zinc-300 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!editingRitual.name.trim()}
                onClick={() => {
                  const saved: AgentRitual = {
                    ...editingRitual,
                    name: editingRitual.name.trim(),
                  };
                  updateSheet((p) => {
                    const exists = p.rituals.some((r) => r.id === saved.id);
                    return {
                      ...p,
                      rituals: exists
                        ? p.rituals.map((r) => (r.id === saved.id ? saved : r))
                        : [...p.rituals, saved],
                    };
                  });
                  setEditingRitual(null);
                }}
                className="rounded bg-purple-600 px-5 py-2 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-50"
              >
                Salvar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Condições / Debuffs */}
      {showConditionsModal && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowConditionsModal(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-zinc-800 bg-[#18181c] shadow-2xl">
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
              <div>
                <h3 className="text-base font-bold text-white">
                  Condições &amp; Debuffs
                </h3>
                <p className="text-[11px] text-zinc-400">
                  Penalidades de dados (-1d20/-2d20), Defesa e custo de PE
                  (Alquebrado) são aplicadas automaticamente nas rolagens e status.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowConditionsModal(false)}
                className="rounded p-1 text-zinc-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center gap-2 border-b border-zinc-800 px-5 py-3">
              <input
                type="text"
                value={conditionSearch}
                onChange={(e) => setConditionSearch(e.target.value)}
                placeholder="Buscar condição (ex: Abalado, Exausto, Vulnerável)..."
                className="flex-1 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-purple-500"
              />
              {(localSheet.conditions ?? []).length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    updateSheet((p) => ({ ...p, conditions: [] }))
                  }
                  className="shrink-0 rounded border border-rose-500/40 bg-rose-600/15 px-3 py-1.5 text-xs font-bold text-rose-300 hover:bg-rose-600/30"
                >
                  Limpar todas
                </button>
              )}
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto p-4">
              {CONDITIONS.filter(
                (c) =>
                  !conditionSearch.trim() ||
                  c.name
                    .toLowerCase()
                    .includes(conditionSearch.trim().toLowerCase()) ||
                  c.shortEffect
                    .toLowerCase()
                    .includes(conditionSearch.trim().toLowerCase())
              ).map((cond) => {
                const active = (localSheet.conditions ?? []).includes(cond.id);
                const isOpen = expandedConditionId === cond.id;
                return (
                  <div
                    key={cond.id}
                    className={`rounded-lg border transition ${
                      active
                        ? 'border-rose-500 bg-rose-950/35'
                        : 'border-zinc-800 bg-[#141418] hover:border-zinc-600'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedConditionId(isOpen ? null : cond.id)
                        }
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-bold text-white">
                              {cond.name}
                            </span>
                            <span className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-300">
                              {cond.category}
                            </span>
                            <SourceBadge source={cond.source} />
                          </div>
                          <div className="mt-0.5 truncate text-[11px] font-semibold text-amber-300">
                            {cond.shortEffect}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => toggleCondition(cond.id)}
                        title={
                          active
                            ? `Remover ${cond.name}`
                            : `Aplicar ${cond.name}`
                        }
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded border transition ${
                          active
                            ? 'border-rose-400 bg-rose-600 text-white'
                            : 'border-zinc-600 bg-zinc-900 text-transparent hover:border-zinc-400'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {isOpen && (
                      <div className="border-t border-zinc-800/80 px-3.5 py-2.5 text-[11px] leading-relaxed text-zinc-300">
                        {cond.description}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mini Pop-up Ativar Poder / Ritual em Cena */}
      {activatingSpec && (
        <div
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setActivatingSpec(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
        >
          {(() => {
            const activeTier =
              activatingSpec.tiers.find((t) => t.id === selectedTierId) ??
              activatingSpec.tiers[0];
            const barLabel = ruleFlags.useDetermination ? 'PD' : 'PE';
            const currentPool = ruleFlags.useDetermination
              ? localSheet.pd.current
              : localSheet.pe.current;
            const totalCost =
              activeTier.peCost > 0
                ? activeTier.peCost + conditionImpact.peCostIncrease
                : 0;
            const willZero = totalCost > currentPool;

            return (
              <div className="w-full max-w-md rounded-xl border border-zinc-800 bg-[#18181c] p-5 shadow-2xl">
                <div className="flex items-center justify-between border-b border-zinc-800 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-white">
                      Ativar: {activatingSpec.sourceName}
                    </h3>
                    <p className="text-[11px] text-zinc-400">
                      {barLabel} disponível:{' '}
                      <strong className="text-white">{currentPool}</strong>
                      {conditionImpact.peCostIncrease > 0 && (
                        <span className="ml-2 text-amber-300">
                          (Alquebrado: +{conditionImpact.peCostIncrease}{' '}
                          {barLabel})
                        </span>
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActivatingSpec(null)}
                    className="rounded p-1 text-zinc-400 hover:text-white"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="mt-4 space-y-4 text-xs">
                  {activatingSpec.tiers.length > 1 && (
                    <div className="space-y-1.5">
                      <label className="block font-bold uppercase text-zinc-400">
                        Versão / Execução
                      </label>
                      <div className="space-y-1.5">
                        {activatingSpec.tiers.map((tier) => {
                          const tCost =
                            tier.peCost > 0
                              ? tier.peCost + conditionImpact.peCostIncrease
                              : 0;
                          const selected = tier.id === activeTier.id;
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              onClick={() => setSelectedTierId(tier.id)}
                              className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition ${
                                selected
                                  ? 'border-purple-500 bg-purple-600/20 text-white'
                                  : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500'
                              }`}
                            >
                              <div>
                                <div className="font-bold">{tier.label}</div>
                                <div className="text-[11px] text-zinc-400">
                                  {tier.summary}
                                </div>
                              </div>
                              <span className="font-mono-code shrink-0 rounded bg-zinc-800 px-2 py-0.5 text-[11px] font-bold text-purple-300">
                                {tCost} {barLabel}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {activatingSpec.requiresWeaponTarget && (
                    <div>
                      <label className="mb-1 block font-bold uppercase text-zinc-400">
                        Arma Alvo em Combate
                      </label>
                      <CompactSelect
                        value={selectedTargetWeaponId}
                        onChange={setSelectedTargetWeaponId}
                        options={combatTargetWeapons.map((w) => ({
                          value: w.id,
                          label: w.label,
                        }))}
                        buttonClassName="w-full justify-between rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white"
                      />
                    </div>
                  )}

                  {activatingSpec.requiresElementChoice && (
                    <div>
                      <label className="mb-1 block font-bold uppercase text-zinc-400">
                        Elemento do Ritual
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {['Conhecimento', 'Energia', 'Morte', 'Sangue'].map(
                          (el) => (
                            <button
                              key={el}
                              type="button"
                              onClick={() => setSelectedEffectElement(el)}
                              className={`rounded-lg border px-2.5 py-1.5 font-bold transition ${
                                selectedEffectElement === el
                                  ? 'border-purple-500 bg-purple-600/25 text-white'
                                  : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500'
                              }`}
                            >
                              {el}
                            </button>
                          )
                        )}
                      </div>
                    </div>
                  )}

                  {willZero && (
                    <div className="flex items-center gap-2 rounded-lg border border-amber-500/50 bg-amber-950/40 px-3 py-2 text-[11px] text-amber-200">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                      <span>
                        {barLabel} insuficiente ({currentPool}/{totalCost}). Ao
                        confirmar, a barra será zerada.
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setActivatingSpec(null)}
                    className="rounded px-3.5 py-2 text-xs font-bold text-zinc-300 hover:text-white"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      executeActivateEffect(
                        activatingSpec,
                        activeTier,
                        activatingSpec.requiresWeaponTarget
                          ? selectedTargetWeaponId
                          : undefined,
                        activatingSpec.requiresElementChoice
                          ? selectedEffectElement
                          : undefined
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded bg-purple-600 px-4 py-2 text-xs font-bold text-white hover:bg-purple-500"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    Ativar ({totalCost} {barLabel})
                  </button>
                </div>
              </div>
            );
          })()}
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
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-zinc-800 bg-zinc-900/70 p-3">
                  <div>
                    <div className="font-bold text-white">
                      Consumir PE/PD ao rolar rituais
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      Desconta automaticamente o custo Normal, Discente ou
                      Verdadeiro (e +1 se Alquebrado) ao clicar nas rolagens de
                      dano/cura dos rituais.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(localSheet.autoConsumeRitualPe)}
                    onChange={(e) =>
                      updateSheet((p) => ({
                        ...p,
                        autoConsumeRitualPe: e.target.checked,
                      }))
                    }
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
      {/* Navbar Mobile fixa na base da tela estilo Guia de Fichamento (abas apontadas para baixo) */}
      <nav
        aria-label="Guias da ficha"
        className="dossier-folder-nav no-scrollbar fixed inset-x-0 bottom-0 z-30 flex items-start gap-1 overflow-x-auto bg-[#141418]/95 px-2.5 pb-1.5 pt-0 backdrop-blur-md lg:hidden"
      >
        {MOBILE_TABS.map((tab) => {
          const isActive = mobileTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setMobileTab(tab.id);
                if (
                  tab.id === 'combate' ||
                  tab.id === 'inventario' ||
                  tab.id === 'habilidades' ||
                  tab.id === 'rituais'
                ) {
                  setActiveTab(tab.id);
                }
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`dossier-folder-tab font-typewriter shrink-0 whitespace-nowrap rounded-b px-3 text-[11px] font-bold uppercase tracking-wider transition ${
                isActive
                  ? 'dossier-folder-tab-active border-x border-b-2 border-x-zinc-600 border-b-purple-500 bg-[#18181c] pb-2 pt-2 text-white'
                  : 'border border-zinc-800 bg-zinc-900/70 py-1.5 text-zinc-400 sm:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
