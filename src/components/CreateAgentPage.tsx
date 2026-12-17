import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  User,
} from 'lucide-react';
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { CLASSES, HABILIDADES, ORIGENS } from '../data/catalog';
import type { CreateAgentParams } from '../services/sheets';
import type { AgentAttributes, AttributeKey } from '../types';
import { compressImageToDataUrl } from '../utils/image';
import {
  formatAbilityDescription,
  formatAbilityName,
  levelToNex,
  nexToLevel,
} from '../utils/progression';
import { AttributePentagram } from './AttributePentagram';
import { SourceBadge } from './CatalogModals';
import { CompactSelect } from './CompactSelect';

const CLASS_DESCRIPTIONS: Record<string, string> = {
  Combatente:
    'Treinado para lutar com todo tipo de armas e encarar o perigo de frente. Especialista em combate direto, resistência física e linha de frente.',
  Especialista:
    'Confia em esperteza, conhecimento técnico, raciocínio rápido e versatilidade para investigar mistérios, infiltrar-se e apoiar a equipe.',
  Ocultista:
    'Estudioso do Outro Lado que domina rituais e entidades paranormais para combater o próprio paranormal, mesmo arriscando sua sanidade.',
  Sobrevivente:
    'Uma pessoa comum sem treinamento formal da Ordem, que depende de improviso, instinto e coragem para sobreviver ao horror.',
};

const ATTR_LABELS: { key: AttributeKey; short: string; full: string }[] = [
  { key: 'agi', short: 'AGI', full: 'Agilidade' },
  { key: 'for', short: 'FOR', full: 'Força' },
  { key: 'int', short: 'INT', full: 'Intelecto' },
  { key: 'pre', short: 'PRE', full: 'Presença' },
  { key: 'vig', short: 'VIG', full: 'Vigor' },
];

const NEX_STEPS = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90, 95, 99,
];
const LEVEL_STEPS = Array.from({ length: 20 }, (_, i) => i + 1);
const STAGE_STEPS = [1, 2, 3, 4, 5];
const MOBILE_CREATE_STEPS = [
  'Informações',
  'Origem',
  'Classe e Trilha',
  'Atributos',
] as const;

function snapNexToStep(val: number): number {
  let closest = NEX_STEPS[0];
  let bestDist = Math.abs(val - closest);
  for (const s of NEX_STEPS) {
    const d = Math.abs(val - s);
    if (d < bestDist) {
      bestDist = d;
      closest = s;
    }
  }
  return closest;
}

interface CreateAgentPageProps {
  defaultPlayerName: string;
  onCancel: () => void;
  onCreate: (params: CreateAgentParams) => Promise<void>;
}

export function CreateAgentPage({
  defaultPlayerName,
  onCancel,
  onCreate,
}: CreateAgentPageProps) {
  const [name, setName] = useState('');
  const [playerName, setPlayerName] = useState(defaultPlayerName);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [imgError, setImgError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [origin, setOrigin] = useState('');
  const [originSearch, setOriginSearch] = useState('');
  const [originSourceFilter, setOriginSourceFilter] = useState<
    'Todos' | 'OP' | 'SaH' | 'AS'
  >('Todos');
  const [expandedOriginId, setExpandedOriginId] = useState<string | null>(null);

  const [className, setClassName] = useState(CLASSES[0]?.name ?? 'Combatente');
  const [trailName, setTrailName] = useState('');
  const [trailsSectionOpen, setTrailsSectionOpen] = useState(false);
  const [trailAbilitiesOpen, setTrailAbilitiesOpen] = useState(false);

  const [useDetermination, setUseDetermination] = useState(false);
  const [separateLevelAndNex, setSeparateLevelAndNex] = useState(false);
  const [nex, setNex] = useState('5');
  const [level, setLevel] = useState('1');
  const [stage, setStage] = useState('1');

  const [attributes, setAttributes] = useState<AgentAttributes>({
    agi: 1,
    for: 1,
    int: 1,
    pre: 1,
    vig: 1,
  });

  const [creating, setCreating] = useState(false);
  const [mobileStep, setMobileStep] = useState<number>(0);

  const goToMobileStep = (next: number) => {
    setMobileStep(Math.max(0, Math.min(MOBILE_CREATE_STEPS.length - 1, next)));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isSurvivor = className === 'Sobrevivente';
  const selectedClassObj =
    CLASSES.find((c) => c.name === className) ?? CLASSES[0];
  const selectedOriginObj = origin
    ? ORIGENS.find((o) => o.name === origin) ?? null
    : null;

  const nexNum = Math.max(0, Math.min(99, Number(nex) || 0));
  const levelNum = Math.max(1, Math.min(20, Number(level) || 1));
  const stageNum = Math.max(1, Math.min(5, Number(stage) || 1));

  // Progressão oficial de pontos de atributo:
  // - Sobrevivente: 3 iniciais + 1 no Estágio 3 (SaHp31)
  // - Outras classes: 4 iniciais + 1 em NEX 20/50/80/95% (ou Nível 4/10/16/19)
  const baseAttrPoints = isSurvivor ? 3 : 4;
  const progressionBonusPoints = isSurvivor
    ? stageNum >= 3
      ? 1
      : 0
    : separateLevelAndNex
      ? [4, 10, 16, 19].filter((m) => levelNum >= m).length
      : [20, 50, 80, 95].filter((m) => nexNum >= m).length;

  const totalDistributablePoints = baseAttrPoints + progressionBonusPoints;
  const totalAttrPoints =
    attributes.agi +
    attributes.for +
    attributes.int +
    attributes.pre +
    attributes.vig;
  const remainingPoints = 5 + totalDistributablePoints - totalAttrPoints;
  const maxAttrCap = progressionBonusPoints > 0 ? 5 : 3;
  const zeroCount = Object.values(attributes).filter((v) => v === 0).length;

  const filteredOrigins = useMemo(() => {
    const q = originSearch.trim().toLowerCase();
    return ORIGENS.filter((o) => {
      if (originSourceFilter === 'OP' && !o.source.startsWith('OP'))
        return false;
      if (originSourceFilter === 'SaH' && !o.source.startsWith('SaH'))
        return false;
      if (originSourceFilter === 'AS' && !o.source.startsWith('AS'))
        return false;
      if (
        q &&
        !o.name.toLowerCase().includes(q) &&
        !o.trainedSkills.toLowerCase().includes(q) &&
        !o.powerName.toLowerCase().includes(q) &&
        !o.description.toLowerCase().includes(q) &&
        !o.source.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [originSearch, originSourceFilter]);

  const selectedTrailAbilities = useMemo(() => {
    if (!trailName) return [];
    const targetPrefix = `${trailName.toLowerCase()} (`;
    return HABILIDADES.filter(
      (h) =>
        h.category === `Trilha (${className})` &&
        h.name.toLowerCase().startsWith(targetPrefix)
    );
  }, [className, trailName]);

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImgError('');
    setUploadingImg(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setAvatarUrl(dataUrl);
    } catch (err) {
      setImgError((err as Error).message || 'Erro ao carregar imagem.');
    } finally {
      setUploadingImg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || creating || remainingPoints < 0) return;
    setCreating(true);
    try {
      await onCreate({
        name: name.trim(),
        playerName: playerName.trim(),
        avatarUrl: avatarUrl.trim(),
        origin,
        className,
        trailName,
        useDetermination,
        separateLevelAndNex,
        nex: isSurvivor ? 0 : nexNum,
        level: isSurvivor ? 0 : levelNum,
        stage: isSurvivor ? stageNum : undefined,
        attributes,
      });
    } finally {
      setCreating(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="min-h-screen overflow-x-hidden bg-[#111114] pb-24 text-zinc-100 lg:pb-16"
    >
      {/* Header fixo */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-[#141418]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex items-center rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-purple-500/60 hover:text-white"
            >
              Cancelar
            </button>
            <div>
              <h1 className="text-base font-extrabold text-white sm:text-lg">
                Criar Novo Agente
              </h1>
              <p className="hidden text-[11px] text-zinc-400 sm:block">
                <strong className="text-zinc-200">
                  {name.trim() || 'Sem nome'}
                </strong>
                {' • '}
                {selectedOriginObj?.name ?? 'Sem origem'}
                {' • '}
                <span className="text-purple-300">
                  {className}
                  {trailName ? ` (${trailName})` : ''}
                </span>
              </p>
            </div>
          </div>

          <div className="hidden items-center gap-2 lg:flex">
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg border border-zinc-700 px-4 py-2 text-xs font-semibold text-zinc-300 hover:bg-zinc-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={creating || !name.trim() || remainingPoints < 0}
              title={
                remainingPoints < 0
                  ? 'Reduza os atributos até não ter pontos negativos'
                  : undefined
              }
              className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-purple-500 disabled:opacity-50"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Criar Ficha
            </button>
          </div>
        </div>

        {/* Indicador de Etapas (somente Mobile) */}
        <div className="border-t border-zinc-800/80 px-4 py-2 lg:hidden">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="font-typewriter font-bold uppercase tracking-wider text-purple-300">
              {mobileStep + 1}. {MOBILE_CREATE_STEPS[mobileStep]}
            </span>
            <span className="font-mono-code text-[10px] text-zinc-400">
              Etapa {mobileStep + 1} de {MOBILE_CREATE_STEPS.length}
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {MOBILE_CREATE_STEPS.map((stepLabel, idx) => (
              <button
                key={stepLabel}
                type="button"
                onClick={() => goToMobileStep(idx)}
                title={stepLabel}
                className={`h-1.5 rounded-full transition ${
                  idx <= mobileStep ? 'bg-purple-500' : 'bg-zinc-800'
                }`}
              />
            ))}
          </div>
        </div>
      </header>

      {/* Faixa isolada de Regras Opcionais (Desktop sempre visível; Mobile na etapa 1 Informações) */}
      <div
        className={`${
          mobileStep === 0 ? 'block' : 'hidden lg:block'
        } border-b border-zinc-800/90 bg-[#17171d]`}
      >
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-zinc-400">
            Regras Opcionais da Mesa
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-200 hover:text-white">
              <input
                type="checkbox"
                checked={useDetermination}
                onChange={(e) => setUseDetermination(e.target.checked)}
                className="h-4 w-4 accent-purple-500"
              />
              <span className="font-semibold">
                Usar PD no lugar de Sanidade + PE
              </span>
              <span className="font-mono-code hidden text-[10px] text-rose-300/80 sm:inline">
                (SaHp105)
              </span>
            </label>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-200 hover:text-white">
              <input
                type="checkbox"
                checked={separateLevelAndNex}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setSeparateLevelAndNex(checked);
                  if (checked) {
                    setLevel(String(nexToLevel(nexNum)));
                  } else {
                    setNex(String(levelToNex(levelNum)));
                  }
                }}
                className="h-4 w-4 accent-purple-500"
              />
              <span className="font-semibold">Usar Nível e NEX separados</span>
              <span className="font-mono-code hidden text-[10px] text-rose-300/80 sm:inline">
                (SaHp98)
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* Corpo em 3 Colunas (Desktop) | Etapas Individuais (Mobile) */}
      <main className="mx-auto grid max-w-[1440px] gap-6 px-4 pt-5 sm:px-6 lg:grid-cols-12 lg:pt-6">
        {/* ================= COLUNA 1: FOTO + INFOS (Etapa 0 no mobile) ================= */}
        <section
          className={`${
            mobileStep === 0 ? 'block' : 'hidden lg:block'
          } min-w-0 space-y-4 lg:col-span-3`}
        >
          {/* Card Foto */}
          <div className="rounded-xl border border-zinc-800 bg-[#17171c] p-4">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-widest text-purple-400">
                Retrato do Agente
              </span>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  title="Remover foto"
                  className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                >
                  <Trash2 className="h-3 w-3" />
                  Remover
                </button>
              )}
            </div>

            {/* Prévia Quadrada */}
            <div className="relative mx-auto aspect-square w-full max-w-[260px] overflow-hidden rounded-xl border-2 border-zinc-700/80 bg-[#111114]">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={name || 'Avatar do agente'}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-zinc-600">
                  <User className="h-16 w-16 stroke-[1.2]" />
                  <span className="text-[11px] text-zinc-500">
                    Sem imagem selecionada
                  </span>
                </div>
              )}
            </div>

            {/* Upload local + URL */}
            <div className="mt-3 space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingImg}
                onClick={() => fileInputRef.current?.click()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-purple-500/60 bg-purple-600/15 px-3 py-2 text-xs font-bold text-purple-200 transition hover:bg-purple-600/25 disabled:opacity-50"
              >
                {uploadingImg ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4" />
                )}
                Subir imagem do computador
              </button>

              <input
                type="url"
                value={avatarUrl.startsWith('data:') ? '' : avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="Ou cole a URL de uma imagem..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-purple-500"
              />
              {imgError && (
                <p className="text-[11px] text-rose-400">{imgError}</p>
              )}
            </div>
          </div>

          {/* Card Infos Básicas e Regras Opcionais */}
          <div className="space-y-3.5 rounded-xl border border-zinc-800 bg-[#17171c] p-4">
            <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-purple-400">
              Informações
            </h2>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Nome do Personagem *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Thiago, Arthur, Joui..."
                className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                Jogador
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Seu nome"
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs text-zinc-200 outline-none focus:border-purple-500"
              />
            </div>

            {/* Progressão: Estágio (Sobrevivente) | NEX 5 em 5% | Nível 1-20 + NEX livre */}
            {isSurvivor ? (
              <div className="space-y-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-purple-300">
                    Estágio (Sobrevivente)
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => setStage(e.target.value)}
                    className="font-mono-code w-full rounded-lg border border-purple-500/50 bg-zinc-900 px-3 py-2 text-sm font-bold text-white outline-none focus:border-purple-400"
                  >
                    {STAGE_STEPS.map((st) => (
                      <option key={st} value={st}>
                        Estágio {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-lg border border-zinc-800 bg-zinc-900/60 px-3 py-2 text-[11px] text-zinc-400">
                  Sobreviventes não possuem NEX nem Nível (travados em{' '}
                  <strong className="text-zinc-200">0</strong>) e evoluem por{' '}
                  <strong className="text-zinc-200">Estágios (1 a 4)</strong>.
                </div>
              </div>
            ) : separateLevelAndNex ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Nível (1–20)
                  </label>
                  <CompactSelect
                    value={level}
                    onChange={setLevel}
                    options={LEVEL_STEPS.map((lv) => ({
                      value: String(lv),
                      label: `Nível ${lv}`,
                    }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    NEX (%) — Livre
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="99"
                    value={nex}
                    onChange={(e) => setNex(e.target.value)}
                    className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  NEX (%)
                </label>
                <CompactSelect
                  value={String(snapNexToStep(nexNum))}
                  onChange={setNex}
                  options={NEX_STEPS.map((step) => ({
                    value: String(step),
                    label: `${step}%`,
                  }))}
                />
              </div>
            )}
          </div>
        </section>

        {/* ================= COLUNA 2: ORIGEM (Etapa 1) + CLASSE & TRILHA (Etapa 2) ================= */}
        <section
          className={`${
            mobileStep === 1 || mobileStep === 2 ? 'block' : 'hidden lg:block'
          } min-w-0 space-y-6 lg:col-span-6`}
        >
          {/* BLOCO ORIGEM */}
          <div
            className={`${
              mobileStep === 1 ? 'block' : 'hidden lg:block'
            } space-y-3 rounded-xl border border-zinc-800 bg-[#17171c] p-4`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-extrabold uppercase tracking-widest text-purple-400">
                  Origem ({ORIGENS.length})
                </h2>
                <p className="text-[11px] text-zinc-400">
                  Perícias treinadas e poder da origem são adicionados automaticamente à ficha.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(['Todos', 'OP', 'SaH', 'AS'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOriginSourceFilter(f)}
                    className={`rounded px-2 py-1 text-[11px] font-bold transition ${
                      originSourceFilter === f
                        ? 'bg-purple-600 text-white'
                        : 'bg-zinc-900 text-zinc-400 hover:text-white'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={originSearch}
                onChange={(e) => setOriginSearch(e.target.value)}
                placeholder="Buscar origem por nome, perícia, poder ou livro (ex: Acadêmico, Ocultismo, SaH)..."
                className="w-full rounded-lg border border-zinc-800 bg-zinc-900 py-2 pl-9 pr-3 text-xs text-white placeholder-zinc-500 outline-none focus:border-purple-500"
              />
            </div>

            <div className="max-h-[340px] space-y-1.5 overflow-y-auto pr-1">
              {filteredOrigins.map((o) => {
                const isSelected = o.name === origin;
                const isOpen = expandedOriginId === o.id;
                return (
                  <div
                    key={o.id}
                    className={`overflow-hidden rounded-lg border transition ${
                      isSelected
                        ? 'border-purple-500 bg-purple-950/20'
                        : 'border-zinc-800 bg-[#121216]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 px-3 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedOriginId(isOpen ? null : o.id)
                        }
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        {isOpen ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                        )}
                        {/* Nome NUNCA é encurtado */}
                        <span className="text-sm font-bold leading-snug text-white">
                          {o.name}
                        </span>
                        <span className="hidden sm:inline-flex">
                          <SourceBadge source={o.source} />
                        </span>
                        {/* Apenas o resumo de perícias/descrição trunca se faltar espaço */}
                        {!isOpen && (o.trainedSkills || o.description) && (
                          <span className="hidden min-w-0 flex-1 truncate text-[11px] text-zinc-500 sm:block">
                            • {o.trainedSkills || o.description}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setOrigin(o.name);
                          setExpandedOriginId(o.id);
                        }}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-md px-3 py-1 text-xs font-bold transition ${
                          isSelected
                            ? 'bg-purple-600 text-white'
                            : 'border border-purple-500/60 text-purple-300 hover:bg-purple-600 hover:text-white'
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                        {isSelected ? 'Escolhida' : 'Escolher'}
                      </button>
                    </div>

                    {isOpen && (
                      <div className="space-y-2 border-t border-purple-500/30 px-4 py-3 text-xs leading-relaxed text-zinc-300">
                        <div className="sm:hidden">
                          <SourceBadge source={o.source} />
                        </div>
                        {o.description && <p>{o.description}</p>}
                        {o.trainedSkills && (
                          <p>
                            <strong className="text-purple-400">
                              Perícias treinadas:{' '}
                            </strong>
                            {o.trainedSkills}
                          </p>
                        )}
                        {o.powerName && (
                          <p className="whitespace-pre-line">
                            <strong className="text-purple-400">
                              {o.powerName}
                              {/[.!?]$/.test(o.powerName) ? '' : '.'}{' '}
                            </strong>
                            {o.powerDescription}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {filteredOrigins.length === 0 && (
                <p className="py-6 text-center text-xs text-zinc-500">
                  Nenhuma origem encontrada para &ldquo;{originSearch}&rdquo;.
                </p>
              )}
            </div>
          </div>

          {/* BLOCO CLASSE & TRILHA */}
          <div
            className={`${
              mobileStep === 2 ? 'block' : 'hidden lg:block'
            } space-y-4 rounded-xl border border-zinc-800 bg-[#17171c] p-4`}
          >
            <h2 className="text-xs font-extrabold uppercase tracking-widest text-purple-400">
              Classe e Trilha
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              {CLASSES.map((c) => {
                const isSelected = c.name === className;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => {
                      setClassName(c.name);
                      setTrailName('');
                      setTrailAbilitiesOpen(false);
                    }}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                      isSelected
                        ? 'border-purple-500 bg-purple-950/25 ring-1 ring-purple-500/40'
                        : 'border-zinc-800 bg-[#121216] hover:border-zinc-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-white">
                          {c.name}
                        </span>
                        <SourceBadge source={c.source} />
                      </div>
                      <p className="mt-1.5 text-[11px] leading-relaxed text-zinc-400">
                        {CLASS_DESCRIPTIONS[c.name] ?? ''}
                      </p>
                    </div>

                    <div className="mt-3 space-y-1 border-t border-zinc-800/80 pt-2.5 text-[11px]">
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 font-mono-code text-zinc-200">
                        <span>
                          <span className="text-red-400">PV:</span> {c.pvInitial}{' '}
                          (+{c.pvPerLevel}/nív)
                        </span>
                        {useDetermination ? (
                          <span>
                            <span className="text-cyan-400">PD:</span>{' '}
                            {c.pdInitial} (+{c.pdPerLevel}/nív)
                          </span>
                        ) : (
                          <>
                            <span>
                              <span className="text-amber-400">PE:</span>{' '}
                              {c.peInitial} (+{c.pePerLevel}/nív)
                            </span>
                            <span>
                              <span className="text-indigo-400">SAN:</span>{' '}
                              {c.sanInitial} (+{c.sanPerLevel}/nív)
                            </span>
                          </>
                        )}
                      </div>
                      <div className="pt-0.5 text-[10px] text-zinc-400">
                        <strong className="text-zinc-300">Proficiências:</strong>{' '}
                        {c.proficiencies}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Trilha opcional (seção recolhível para mobile e desktop) */}
            <div className="border-t border-zinc-800 pt-3">
              <div className="overflow-hidden rounded-lg border border-zinc-800 bg-[#121216]">
                <button
                  type="button"
                  onClick={() => setTrailsSectionOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-zinc-900/70"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    {trailsSectionOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">
                        Trilha de {selectedClassObj.name}
                      </div>
                      <div className="text-[10px] text-zinc-400">
                        Opcional — geralmente escolhida{' '}
                        {isSurvivor
                          ? 'no Estágio 2'
                          : separateLevelAndNex
                            ? 'no Nível 2'
                            : 'em NEX 10%'}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-bold ${
                      trailName
                        ? 'border-purple-500/60 bg-purple-600/20 text-purple-300'
                        : 'border-zinc-700 bg-zinc-900 text-zinc-400'
                    }`}
                  >
                    {trailName || 'Sem trilha'}
                  </span>
                </button>

                {trailsSectionOpen && (
                  <div className="space-y-3 border-t border-zinc-800 p-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setTrailName('');
                          setTrailAbilitiesOpen(false);
                        }}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          trailName === ''
                            ? 'border-purple-500 bg-purple-600 text-white'
                            : 'border-zinc-800 bg-zinc-900 text-zinc-300 hover:border-zinc-700'
                        }`}
                      >
                        Sem trilha ainda
                      </button>
                      {selectedClassObj.trails.map((t) => {
                        const active = trailName === t.name;
                        return (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setTrailName(t.name);
                              setTrailAbilitiesOpen(false);
                            }}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                              active
                                ? 'border-purple-500 bg-purple-600 text-white'
                                : 'border-zinc-800 bg-zinc-900 text-zinc-200 hover:border-zinc-700'
                            }`}
                          >
                            <span>{t.name}</span>
                            <span className="font-mono-code text-[10px] opacity-80">
                              {t.source}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {selectedTrailAbilities.length > 0 && (
                      <div className="overflow-hidden rounded-lg border border-zinc-800 bg-[#17171c]">
                        <button
                          type="button"
                          onClick={() => setTrailAbilitiesOpen((v) => !v)}
                          className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition hover:bg-zinc-900/70"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            {trailAbilitiesOpen ? (
                              <ChevronUp className="h-4 w-4 shrink-0 text-purple-400" />
                            ) : (
                              <ChevronDown className="h-4 w-4 shrink-0 text-purple-400" />
                            )}
                            <span className="shrink-0 whitespace-nowrap text-sm font-bold text-white">
                              Habilidades
                            </span>
                            <span className="rounded bg-purple-500/15 px-1.5 py-0.5 text-[10px] font-bold text-purple-300">
                              {trailName} ({selectedTrailAbilities.length})
                            </span>
                          </div>
                          <SourceBadge
                            source={
                              selectedClassObj.trails.find(
                                (t) => t.name === trailName
                              )?.source
                            }
                          />
                        </button>

                        {trailAbilitiesOpen && (
                          <div className="max-h-72 space-y-2.5 overflow-y-auto border-t border-purple-500/30 px-4 py-3 text-xs">
                            {selectedTrailAbilities.map((ab) => {
                              const rules = {
                                useDetermination,
                                separateLevelAndNex,
                              };
                              const displayName = formatAbilityName(
                                ab.name,
                                rules
                              );
                              const displayDesc = formatAbilityDescription(
                                ab,
                                rules
                              ).text;
                              return (
                                <div
                                  key={ab.id}
                                  className="whitespace-pre-line leading-relaxed text-zinc-300"
                                >
                                  <span className="font-bold text-purple-300">
                                    {displayName}:{' '}
                                  </span>
                                  {displayDesc}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ================= COLUNA 3: ATRIBUTOS (Etapa 3 no mobile) ================= */}
        <section
          className={`${
            mobileStep === 3 ? 'block' : 'hidden lg:block'
          } min-w-0 space-y-4 lg:col-span-3`}
        >
          <div className="rounded-xl border border-zinc-800 bg-[#17171c] p-4">
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-[11px] font-extrabold uppercase tracking-widest text-purple-400">
                Atributos
              </h2>
              <button
                type="button"
                onClick={() =>
                  setAttributes({ agi: 1, for: 1, int: 1, pre: 1, vig: 1 })
                }
                title="Resetar para 1 em tudo"
                className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white"
              >
                <RotateCcw className="h-3 w-3" />
                Resetar
              </button>
            </div>
            <p className="mb-3 text-[11px] leading-relaxed text-zinc-400">
              {isSurvivor ? (
                <>
                  <strong className="text-zinc-200">Sobrevivente:</strong>{' '}
                  começa com 1 em cada atributo e{' '}
                  <strong className="text-zinc-200">3 pontos</strong> iniciais
                  (+1 no Estágio 3). Pode reduzir 1 atributo para 0 para ganhar
                  +1 ponto.
                </>
              ) : (
                <>
                  Todos começam em 1 com{' '}
                  <strong className="text-zinc-200">4 pontos</strong> iniciais
                  (+1 em{' '}
                  {separateLevelAndNex
                    ? 'Nível 4, 10, 16 e 19'
                    : 'NEX 20%, 50%, 80% e 95%'}
                  ). Pode reduzir 1 atributo para 0 para ganhar +1 ponto.
                </>
              )}
            </p>

            <div className="mb-3 space-y-1 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-zinc-400">Pontos disponíveis:</span>
                <span
                  className={`font-mono-code font-extrabold ${
                    remainingPoints === 0
                      ? 'text-emerald-400'
                      : remainingPoints < 0
                        ? 'text-rose-400'
                        : 'text-purple-300'
                  }`}
                >
                  {remainingPoints > 0 ? `+${remainingPoints}` : remainingPoints}
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] text-zinc-500">
                <span>
                  Base: {baseAttrPoints}
                  {progressionBonusPoints > 0
                    ? ` + Progressão: +${progressionBonusPoints}`
                    : ''}
                </span>
                <span>Máx./atributo: {maxAttrCap}</span>
              </div>
              {remainingPoints < 0 && (
                <div className="pt-0.5 text-[10px] font-semibold text-rose-400">
                  Pontos de atributo excedidos. Reduza antes de criar a ficha.
                </div>
              )}
              {zeroCount > 1 && (
                <div className="pt-0.5 text-[10px] text-amber-400">
                  Atenção: pela regra, apenas 1 atributo pode ser reduzido para 0.
                </div>
              )}
            </div>

            <AttributePentagram
              attributes={attributes}
              readOnly
              onChange={setAttributes}
              onRollAttribute={() => {}}
            />

            {/* Controles - / + (única forma de edição na criação) */}
            <div className="mt-3 space-y-1.5">
              {ATTR_LABELS.map(({ key, short, full }) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-lg border border-zinc-800/80 bg-[#121216] px-3 py-1.5 text-xs"
                >
                  <div>
                    <span className="font-mono-code font-extrabold text-purple-300">
                      {short}
                    </span>
                    <span className="ml-2 text-zinc-400">{full}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={attributes[key] <= 0}
                      onClick={() =>
                        setAttributes((p) => ({
                          ...p,
                          [key]: Math.max(0, p[key] - 1),
                        }))
                      }
                      className="flex h-6 w-6 items-center justify-center rounded border border-zinc-700 bg-zinc-900 font-bold text-zinc-200 hover:border-purple-500 disabled:opacity-35"
                    >
                      -
                    </button>
                    <span className="font-mono-code w-6 text-center font-bold text-white">
                      {attributes[key]}
                    </span>
                    <button
                      type="button"
                      disabled={
                        attributes[key] >= maxAttrCap || remainingPoints <= 0
                      }
                      onClick={() =>
                        setAttributes((p) => ({
                          ...p,
                          [key]: Math.min(maxAttrCap, p[key] + 1),
                        }))
                      }
                      className="flex h-6 w-6 items-center justify-center rounded border border-zinc-700 bg-zinc-900 font-bold text-zinc-200 hover:border-purple-500 disabled:opacity-35"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Rodapé fixo Mobile com Voltar / Avançar / Criar Ficha */}
      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-800 bg-[#141418]/95 px-4 py-3 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3">
          {mobileStep > 0 ? (
            <button
              type="button"
              onClick={() => goToMobileStep(mobileStep - 1)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2 text-xs font-bold text-zinc-200 hover:border-purple-500"
            >
              <ArrowLeft className="h-4 w-4" />
              Voltar
            </button>
          ) : (
            <div />
          )}

          {mobileStep < MOBILE_CREATE_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => goToMobileStep(mobileStep + 1)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-purple-500"
            >
              Avançar
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={creating || !name.trim() || remainingPoints < 0}
              title={
                !name.trim()
                  ? 'Preencha o nome do personagem na etapa 1 (Informações)'
                  : remainingPoints < 0
                    ? 'Reduza os atributos até não ter pontos negativos'
                    : undefined
              }
              className="inline-flex items-center gap-2 rounded-lg bg-purple-600 px-5 py-2 text-xs font-extrabold uppercase tracking-wider text-white transition hover:bg-purple-500 disabled:opacity-50"
            >
              {creating && <Loader2 className="h-4 w-4 animate-spin" />}
              Criar Ficha
            </button>
          )}
        </div>
      </footer>
    </form>
  );
}
