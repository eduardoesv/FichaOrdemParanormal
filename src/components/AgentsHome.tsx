import {
  BookOpen,
  Copy,
  FileText,
  Loader2,
  LogOut,
  Plus,
  Shield,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { CLASSES, ORIGENS } from '../data/catalog';
import { isFirebaseConfigured } from '../services/firebase';
import type { CreateAgentParams } from '../services/sheets';
import type { AgentSheet, UserProfile } from '../types';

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
  const [className, setClassName] = useState(CLASSES[0]?.name ?? 'Combatente');
  const [trailName, setTrailName] = useState('');
  const [useHorrorRules, setUseHorrorRules] = useState(false);
  const [nex, setNex] = useState('5');
  const [level, setLevel] = useState('1');
  const [creating, setCreating] = useState(false);

  const selectedClassObj = CLASSES.find((c) => c.name === className) ?? CLASSES[0];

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
        useHorrorRules,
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

      {/* Modal Criar Agente */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-purple-500/30 bg-[#18181c] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white">Criar Novo Agente</h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  Nome do Personagem
                </label>
                <input
                  type="text"
                  autoFocus
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex: Yuta, Arthur, Joui..."
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-purple-500"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Origem ({ORIGENS.length})
                  </label>
                  <select
                    value={origin}
                    onChange={(e) => setOrigin(e.target.value)}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-sm text-white outline-none focus:border-purple-500"
                  >
                    {ORIGENS.map((o) => (
                      <option key={o.id} value={o.name}>
                        {o.name} ({o.source === 'Ordem 1.3' ? '1.3' : 'SaH'})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Classe
                  </label>
                  <select
                    value={className}
                    onChange={(e) => {
                      setClassName(e.target.value);
                      setTrailName('');
                    }}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-sm text-white outline-none focus:border-purple-500"
                  >
                    {CLASSES.map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Trilha (opcional)
                  </label>
                  <select
                    value={trailName}
                    onChange={(e) => setTrailName(e.target.value)}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-sm text-white outline-none focus:border-purple-500"
                  >
                    <option value="">Sem trilha ainda</option>
                    {selectedClassObj.trails.map((t) => (
                      <option key={t.id} value={t.name}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    Regra de Recursos
                  </label>
                  <select
                    value={useHorrorRules ? 'sah' : 'base'}
                    onChange={(e) => setUseHorrorRules(e.target.value === 'sah')}
                    className="w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2.5 text-sm text-white outline-none focus:border-purple-500"
                  >
                    <option value="base">Ordem 1.3 (PV / PE / SAN)</option>
                    <option value="sah">Sobrevivendo ao Horror (PV / PD)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    NEX (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="99"
                    value={nex}
                    onChange={(e) => setNex(e.target.value)}
                    className="font-mono-code w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-sm text-white outline-none focus:border-purple-500"
                  />
                </div>
                {useHorrorRules && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                      Nível
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={level}
                      onChange={(e) => setLevel(e.target.value)}
                      className="font-mono-code w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-sm text-white outline-none focus:border-purple-500"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2">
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
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
