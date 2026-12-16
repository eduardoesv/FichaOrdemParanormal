import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  Loader2,
  LogOut,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { CLASSES, HABILIDADES, ORIGENS } from '../data/catalog';
import { isFirebaseConfigured } from '../services/firebase';
import type { CreateAgentParams } from '../services/sheets';
import type { AgentSheet, UserProfile } from '../types';
import { SourceBadge } from './CatalogModals';

const CLASS_DESCRIPTIONS: Record<string, string> = {
  Combatente:
    'Treinado para lutar com todo tipo de armas e encarar o perigo de frente. Especialista em combate direto, resistência física e táticas de linha de frente.',
  Especialista:
    'Confia em esperteza, conhecimento técnico, raciocínio rápido e versatilidade para investigar mistérios, infiltrar-se e apoiar a equipe.',
  Ocultista:
    'Estudioso do Outro Lado que domina rituais e entidades paranormais para combater o próprio paranormal, mesmo arriscando sua sanidade.',
  Sobrevivente:
    'Uma pessoa comum sem treinamento formal da Ordem, que depende de improviso, instinto e coragem para sobreviver ao horror (regra de Sobrevivendo ao Horror).',
};

interface AgentsHomeProps {
  user: UserProfile | null;
  authLoading: boolean;
  sheets: AgentSheet[];
  sheetsLoading: boolean;
  sheetsError: string;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onCreateSheet: (params: CreateAgentParams) => Promise<void>;
  onDuplicateSheet: (sheet: AgentSheet) => Promise<void>;
  onDeleteSheet: (sheet: AgentSheet) => Promise<void>;
  onSelectSheet: (sheetId: string) => void;
}

export function AgentsHome({
  user,
  authLoading,
  sheets,
  sheetsLoading,
  sheetsError,
  onSignIn,
  onSignOut,
  onCreateSheet,
  onDuplicateSheet,
  onDeleteSheet,
  onSelectSheet,
}: AgentsHomeProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Create form state
  const [name, setName] = useState('');
  const [origin, setOrigin] = useState(ORIGENS[0]?.name ?? 'Acadêmico');
  const [originSearch, setOriginSearch] = useState('');
  const [originSourceFilter, setOriginSourceFilter] = useState<'Todos' | 'OP' | 'SaH' | 'AS'>('Todos');
  const [expandedOriginId, setExpandedOriginId] = useState<string | null>(
    ORIGENS[0]?.id ?? null
  );
  const [className, setClassName] = useState(CLASSES[0]?.name ?? 'Combatente');
  const [trailName, setTrailName] = useState('');
  const [useDetermination, setUseDetermination] = useState(false);
  const [separateLevelAndNex, setSeparateLevelAndNex] = useState(false);
  const [nex, setNex] = useState('5');
  const [level, setLevel] = useState('1');
  const [creating, setCreating] = useState(false);

  const selectedClassObj = CLASSES.find((c) => c.name === className) ?? CLASSES[0];
  const selectedOriginObj = ORIGENS.find((o) => o.name === origin) ?? ORIGENS[0];

  const filteredOrigins = useMemo(() => {
    const q = originSearch.trim().toLowerCase();
    return ORIGENS.filter((o) => {
      if (originSourceFilter === 'OP' && !o.source.startsWith('OP')) return false;
      if (originSourceFilter === 'SaH' && !o.source.startsWith('SaH')) return false;
      if (originSourceFilter === 'AS' && !o.source.startsWith('AS')) return false;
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

  const handleLogin = async () => {
    setAuthError('');
    setSigningIn(true);
    try {
      await onSignIn();
    } catch (err) {
      setAuthError((err as Error).message || 'Erro ao entrar com Google.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleCreateSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || creating) return;
    setCreating(true);
    try {
      await onCreateSheet({
        name: name.trim(),
        origin,
        className,
        trailName,
        useDetermination,
        separateLevelAndNex,
        nex: Math.max(0, Math.min(99, Number(nex) || 5)),
        level: Math.max(1, Math.min(20, Number(level) || 1)),
      });
      setName('');
      setTrailName('');
      setShowCreateModal(false);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#111114] pb-20 text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-[#111114]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-600/20 text-purple-400 ring-1 ring-purple-500/40">
              <Shield className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                Ordem Paranormal — Fichas
              </h1>
              <p className="text-[11px] text-zinc-400">
                Ordem 1.3 + Sobrevivendo ao Horror
              </p>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900 py-1 pl-1.5 pr-3">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    className="h-6 w-6 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-purple-600/30 text-xs font-bold text-purple-300">
                    {user.displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="hidden max-w-[140px] truncate text-xs font-semibold text-zinc-200 sm:inline">
                  {user.displayName}
                </span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                title="Sair"
                className="rounded-xl border border-zinc-800 bg-zinc-900 p-2 text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
        {authLoading ? (
          <div className="flex flex-col items-center justify-center py-24 text-zinc-400">
            <Loader2 className="h-7 w-7 animate-spin text-purple-400" />
            <p className="mt-3 text-sm">Verificando sessão...</p>
          </div>
        ) : !user ? (
          <section className="mx-auto max-w-2xl py-12 text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/30 bg-purple-500/10 px-3.5 py-1 text-xs font-semibold text-purple-300">
              <Sparkles className="h-3.5 w-3.5" />
              Catálogo completo: Ordem 1.3 + Sobrevivendo ao Horror
            </div>
            <h2 className="mt-5 text-4xl font-extrabold tracking-tight text-white">
              Gerencie seus agentes da{' '}
              <span className="text-purple-400">Ordo Realitas</span>
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-zinc-400">
              Todas as 45 origens, 27 trilhas, 180 poderes, 98 rituais com
              símbolos oficiais, 134 armas/itens e 114 modificações e maldições
              prontos para adicionar na sua ficha com rolador integrado.
            </p>

            <div className="mt-8 flex justify-center">
              <button
                type="button"
                disabled={signingIn}
                onClick={handleLogin}
                className="inline-flex items-center gap-3 rounded-xl bg-white px-7 py-3.5 text-sm font-extrabold text-zinc-950 shadow-xl transition hover:bg-zinc-100 disabled:opacity-60"
              >
                {signingIn ? (
                  <Loader2 className="h-5 w-5 animate-spin text-zinc-700" />
                ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z" />
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z" />
                    <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z" />
                    <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z" />
                  </svg>
                )}
                {isFirebaseConfigured
                  ? 'Entrar com Google'
                  : 'Entrar no Modo Local'}
              </button>
            </div>
            {authError && (
              <p className="mt-3 text-xs text-rose-400">{authError}</p>
            )}
          </section>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold text-white">
                  Meus Agentes ({sheets.length})
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Selecione uma ficha para jogar ou crie um novo personagem.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-purple-500"
              >
                <Plus className="h-4 w-4" />
                Novo Agente
              </button>
            </div>

            {sheetsError && (
              <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                {sheetsError}
              </div>
            )}

            {sheetsLoading ? (
              <div className="flex items-center gap-2 py-12 text-sm text-zinc-400">
                <Loader2 className="h-4 w-4 animate-spin text-purple-400" />
                Carregando fichas...
              </div>
            ) : sheets.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-16 text-center">
                <FileText className="mx-auto h-10 w-10 text-purple-400/70" />
                <h3 className="mt-3 text-base font-bold text-white">
                  Nenhuma ficha criada ainda
                </h3>
                <p className="mt-1 text-sm text-zinc-400">
                  Clique em &ldquo;Novo Agente&rdquo; para criar sua primeira ficha de Ordem Paranormal.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sheets.map((sheet) => (
                  <div
                    key={sheet.id}
                    className="group flex flex-col justify-between rounded-2xl border border-zinc-800 bg-[#18181c] p-5 transition hover:border-purple-500/50"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectSheet(sheet.id)}
                      className="text-left"
                    >
                      <div className="flex items-center gap-3.5">
                        {sheet.avatarUrl ? (
                          <img
                            src={sheet.avatarUrl}
                            alt={sheet.name}
                            className="h-14 w-14 shrink-0 rounded-xl object-cover ring-1 ring-white/10"
                          />
                        ) : (
                          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-zinc-800 text-zinc-500">
                            <User className="h-7 w-7" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <h3 className="truncate text-lg font-extrabold text-white group-hover:text-purple-300">
                            {sheet.name}
                          </h3>
                          <p className="truncate text-xs text-zinc-400">
                            {sheet.className}
                            {sheet.trailName ? ` (${sheet.trailName})` : ''} •{' '}
                            {sheet.origin}
                          </p>
                          <div className="font-mono-code mt-1 flex flex-wrap gap-1.5 text-[10px]">
                            <span className="rounded bg-purple-500/15 px-1.5 py-0.5 font-bold text-purple-300">
                              NEX {sheet.nex}%
                            </span>
                            {sheet.useHorrorRules && (
                              <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-bold text-cyan-300">
                                Nível {sheet.level} • PD
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="font-mono-code mt-4 grid grid-cols-3 gap-2 text-center text-[11px]">
                        <div className="rounded-lg bg-red-950/50 py-1.5 text-red-300 ring-1 ring-red-500/20">
                          PV {sheet.hp.current}/{sheet.hp.max}
                        </div>
                        {sheet.useHorrorRules ? (
                          <div className="col-span-2 rounded-lg bg-cyan-950/50 py-1.5 text-cyan-300 ring-1 ring-cyan-500/20">
                            PD {sheet.pd.current}/{sheet.pd.max}
                          </div>
                        ) : (
                          <>
                            <div className="rounded-lg bg-amber-950/50 py-1.5 text-amber-300 ring-1 ring-amber-500/20">
                              PE {sheet.pe.current}/{sheet.pe.max}
                            </div>
                            <div className="rounded-lg bg-sky-950/50 py-1.5 text-sky-300 ring-1 ring-sky-500/20">
                              SAN {sheet.san.current}/{sheet.san.max}
                            </div>
                          </>
                        )}
                      </div>
                    </button>

                    <div className="mt-4 flex items-center justify-between border-t border-zinc-800 pt-3">
                      <button
                        type="button"
                        onClick={() => onSelectSheet(sheet.id)}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-purple-400 hover:text-purple-300"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Abrir Ficha
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => onDuplicateSheet(sheet)}
                          title="Duplicar ficha"
                          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-800 hover:text-zinc-200"
                        >
                          <Copy className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSheet(sheet)}
                          title="Excluir ficha"
                          className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal Criar Agente — Tela única completa com detalhes de Origem, Classe e Trilha */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 backdrop-blur-sm sm:p-5">
          <form
            onSubmit={handleCreateSubmit}
            className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-purple-500/35 bg-[#151519] shadow-2xl"
          >
            {/* Header fixo */}
            <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-4">
              <div>
                <h3 className="text-lg font-extrabold text-white">
                  Criar Novo Agente
                </h3>
                <p className="text-xs text-zinc-400">
                  Consulte e escolha tudo em uma única tela — os atributos podem ser distribuídos depois direto na ficha.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Corpo rolável único */}
            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              {/* 1. IDENTIFICAÇÃO & REGRAS OPCIONAIS */}
              <section className="space-y-3 rounded-xl border border-zinc-800 bg-[#1a1a1f] p-4">
                <h4 className="text-xs font-extrabold uppercase tracking-widest text-purple-400">
                  1. Identificação e Regras Opcionais
                </h4>

                <div className="grid gap-3 sm:grid-cols-12">
                  <div className={separateLevelAndNex ? 'sm:col-span-6' : 'sm:col-span-9'}>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Nome do Personagem
                    </label>
                    <input
                      type="text"
                      autoFocus
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Yuta, Arthur, Joui..."
                      className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-sm text-white outline-none focus:border-purple-500"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      NEX (%)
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

                  {separateLevelAndNex && (
                    <div className="sm:col-span-3">
                      <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                        Nível
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="20"
                        value={level}
                        onChange={(e) => setLevel(e.target.value)}
                        className="font-mono-code w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white outline-none focus:border-purple-500"
                      />
                    </div>
                  )}
                </div>

                <div className="grid gap-2.5 pt-1 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-900/80 p-3 transition hover:border-purple-500/40">
                    <input
                      type="checkbox"
                      checked={useDetermination}
                      onChange={(e) => setUseDetermination(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-purple-500"
                    />
                    <div>
                      <div className="text-xs font-bold text-white">
                        Usar PD no lugar de Sanidade + PE
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Substitui PE e Sanidade por Pontos de Determinação (SaHp105).
                      </div>
                    </div>
                  </label>

                  <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-zinc-800 bg-zinc-900/80 p-3 transition hover:border-purple-500/40">
                    <input
                      type="checkbox"
                      checked={separateLevelAndNex}
                      onChange={(e) => setSeparateLevelAndNex(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-purple-500"
                    />
                    <div>
                      <div className="text-xs font-bold text-white">
                        Usar Nível e NEX separados
                      </div>
                      <div className="text-[11px] text-zinc-400">
                        Desvincula progressão de Nível da exposição paranormal (SaHp98).
                      </div>
                    </div>
                  </label>
                </div>
              </section>

              {/* 2. ORIGEM (lista expansível estilo CRIS com busca e detalhes) */}
              <section className="space-y-3 rounded-xl border border-zinc-800 bg-[#1a1a1f] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-extrabold uppercase tracking-widest text-purple-400">
                      2. Origem ({ORIGENS.length})
                    </h4>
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

                {/* Lista rolável de Origens expansíveis */}
                <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {filteredOrigins.map((o) => {
                    const isSelected = o.name === origin;
                    const isOpen = expandedOriginId === o.id;
                    return (
                      <div
                        key={o.id}
                        className={`overflow-hidden rounded-lg border transition ${
                          isSelected
                            ? 'border-purple-500 bg-purple-950/20'
                            : 'border-zinc-800 bg-[#141418]'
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
                            <span className="truncate text-sm font-bold text-white">
                              {o.name}
                            </span>
                            <SourceBadge source={o.source} />
                            {o.trainedSkills && !isOpen && (
                              <span className="hidden truncate text-[11px] text-zinc-500 md:inline">
                                • {o.trainedSkills}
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
                              <p>
                                <strong className="text-purple-400">
                                  {o.powerName}.{' '}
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
              </section>

              {/* 3. CLASSE & TRILHA (cards lado a lado com todas as infos) */}
              <section className="space-y-3 rounded-xl border border-zinc-800 bg-[#1a1a1f] p-4">
                <h4 className="text-xs font-extrabold uppercase tracking-widest text-purple-400">
                  3. Classe e Trilha (opcional)
                </h4>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {CLASSES.map((c) => {
                    const isSelected = c.name === className;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => {
                          setClassName(c.name);
                          setTrailName('');
                        }}
                        className={`flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                          isSelected
                            ? 'border-purple-500 bg-purple-950/25 ring-1 ring-purple-500/40'
                            : 'border-zinc-800 bg-[#141418] hover:border-zinc-700'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-white">
                              {c.name}
                            </span>
                            <SourceBadge source={c.source} />
                          </div>
                          <p className="mt-2 text-[11px] leading-relaxed text-zinc-400">
                            {CLASS_DESCRIPTIONS[c.name] ?? ''}
                          </p>
                        </div>

                        <div className="mt-3 space-y-1 border-t border-zinc-800/80 pt-2.5 text-[11px]">
                          <div className="font-mono-code text-zinc-200">
                            <span className="text-red-400">PV:</span> {c.pvInitial} (+{c.pvPerLevel}/nív)
                          </div>
                          {useDetermination ? (
                            <div className="font-mono-code text-zinc-200">
                              <span className="text-cyan-400">PD:</span> {c.pdInitial} (+{c.pdPerLevel}/nív)
                            </div>
                          ) : (
                            <>
                              <div className="font-mono-code text-zinc-200">
                                <span className="text-amber-400">PE:</span> {c.peInitial} (+{c.pePerLevel}/nív)
                              </div>
                              <div className="font-mono-code text-zinc-200">
                                <span className="text-indigo-400">SAN:</span> {c.sanInitial} (+{c.sanPerLevel}/nív)
                              </div>
                            </>
                          )}
                          <div className="pt-1 text-[10px] text-zinc-400">
                            <strong className="text-zinc-300">Prof.:</strong>{' '}
                            {c.proficiencies}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Trilha opcional da classe selecionada */}
                <div className="space-y-2 pt-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Trilha de {selectedClassObj.name} (opcional — geralmente escolhida em NEX 10%)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setTrailName('')}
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
                          onClick={() => setTrailName(t.name)}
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
                    <div className="mt-2 space-y-1.5 rounded-lg border border-purple-500/25 bg-[#141418] p-3 text-xs">
                      <div className="font-bold text-purple-300">
                        Habilidades da trilha {trailName}:
                      </div>
                      {selectedTrailAbilities.map((ab) => (
                        <div key={ab.id} className="leading-relaxed text-zinc-300">
                          <span className="font-bold text-white">{ab.name}: </span>
                          {ab.description}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Rodapé fixo com resumo + botão Criar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 bg-[#121216] px-5 py-3.5">
              <div className="text-xs text-zinc-400">
                <strong className="text-white">{name.trim() || 'Novo Agente'}</strong>
                {' • '}
                <span>{selectedOriginObj?.name}</span>
                {' • '}
                <span className="text-purple-300">
                  {className}
                  {trailName ? ` (${trailName})` : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:bg-zinc-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating || !name.trim()}
                  className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-5 py-2 text-sm font-bold text-white hover:bg-purple-500 disabled:opacity-50"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Criar Ficha
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
