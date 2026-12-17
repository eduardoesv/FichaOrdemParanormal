import {
  BookOpen,
  Check,
  Copy,
  Download,
  FileText,
  Loader2,
  LogOut,
  Plus,
  Share2,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { useRef, useState, type ChangeEvent } from 'react';
import { isFirebaseConfigured } from '../services/firebase';
import type { AgentSheet, UserProfile } from '../types';
import {
  buildShareCopyLink,
  downloadSheetJson,
  parseImportedSheetFile,
} from '../utils/sheetTransfer';

interface AgentsHomeProps {
  user: UserProfile | null;
  authLoading: boolean;
  sheets: AgentSheet[];
  sheetsLoading: boolean;
  sheetsError: string;
  incomingShare: Partial<AgentSheet> | null;
  incomingShareLoading: boolean;
  incomingShareError: string;
  onAcceptIncomingShare: (updateExisting?: boolean) => Promise<void>;
  onDismissIncomingShare: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenCreate: () => void;
  onImportSheetRaw: (raw: unknown) => Promise<void>;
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
  incomingShare,
  incomingShareLoading,
  incomingShareError,
  onAcceptIncomingShare,
  onDismissIncomingShare,
  onSignIn,
  onSignOut,
  onOpenCreate,
  onImportSheetRaw,
  onDuplicateSheet,
  onDeleteSheet,
  onSelectSheet,
}: AgentsHomeProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importError, setImportError] = useState('');
  const [importingFile, setImportingFile] = useState(false);
  const [acceptingShare, setAcceptingShare] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportingFile(true);
    try {
      const raw = await parseImportedSheetFile(file);
      await onImportSheetRaw(raw);
    } catch (err) {
      setImportError(
        (err as Error).message || 'Não foi possível importar o arquivo JSON.'
      );
    } finally {
      setImportingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleShareCopy = async (sheet: AgentSheet) => {
    const link = buildShareCopyLink(sheet, isFirebaseConfigured);
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      window.prompt('Copie o link para compartilhar esta ficha:', link);
    }
    setCopiedId(sheet.id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === sheet.id ? null : prev));
    }, 2200);
  };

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

  return (
    <div className="min-h-screen bg-[#111114] pb-20 text-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-[#111114]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center">
              <img
                src="/ordo-light.png"
                alt="Ordo Realitas"
                className="ordo-logo-light h-10 w-10 object-contain"
              />
              <img
                src="/ordo-dark.png"
                alt="Ordo Realitas"
                className="ordo-logo-dark h-10 w-10 object-contain"
              />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white sm:text-lg">
                Ordem Paranormal — Fichas
              </h1>
              <p className="text-[11px] text-zinc-400">
                Ordem 1.3 + Sobrevivendo ao Horror + Arquivos Secretos
              </p>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 text-right sm:flex">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    className="h-8 w-8 rounded-full border border-zinc-700 object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-purple-600/25 text-xs font-bold text-purple-300">
                    {user.displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="leading-tight">
                  <div className="text-xs font-semibold text-white">
                    {user.displayName}
                  </div>
                  <div className="text-[10px] text-zinc-500">{user.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-zinc-700 hover:text-white"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sair
              </button>
            </div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        {!isFirebaseConfigured && (
          <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
            <strong>Modo Local Ativo:</strong> as fichas estão sendo salvas no
            seu navegador (<code>localStorage</code>). Configure o{' '}
            <code>.env.local</code> com seu projeto Firebase para ativar o Login
            Google e sincronização na nuvem.
          </div>
        )}

        {/* Banner de Ficha Compartilhada Recebida via Link */}
        {incomingShareLoading && (
          <div className="mb-6 flex items-center gap-2 rounded-xl border border-purple-500/35 bg-purple-600/10 px-4 py-3 text-xs text-purple-200">
            <Loader2 className="h-4 w-4 animate-spin" />
            Carregando ficha compartilhada...
          </div>
        )}

        {incomingShareError && (
          <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
            <span>{incomingShareError}</span>
            <button
              type="button"
              onClick={onDismissIncomingShare}
              className="rounded p-1 hover:bg-rose-500/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {incomingShare && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-purple-500/50 bg-purple-950/25 px-5 py-4 shadow-lg">
            <div className="flex items-center gap-3.5">
              {incomingShare.avatarUrl ? (
                <img
                  src={incomingShare.avatarUrl}
                  alt={incomingShare.name || 'Agente'}
                  className="h-12 w-12 rounded-xl object-cover ring-1 ring-purple-400/40"
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-600/20 text-purple-300">
                  <User className="h-6 w-6" />
                </div>
              )}
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-purple-300">
                  Ficha compartilhada com você
                </div>
                <div className="text-base font-extrabold text-white">
                  {incomingShare.name || 'Agente'}
                </div>
                <div className="text-xs text-zinc-400">
                  {incomingShare.className || 'Combatente'}
                  {incomingShare.trailName ? ` (${incomingShare.trailName})` : ''}
                  {incomingShare.origin ? ` • ${incomingShare.origin}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {user ? (
                <div className="flex flex-wrap items-center gap-2">
                  {incomingShare.id && sheets.some((s) => s.id === incomingShare.id) && (
                    <button
                      type="button"
                      disabled={acceptingShare}
                      onClick={async () => {
                        setAcceptingShare(true);
                        try {
                          await onAcceptIncomingShare(true);
                        } finally {
                          setAcceptingShare(false);
                        }
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                    >
                      {acceptingShare ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                      Atualizar Ficha Existente
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={acceptingShare}
                    onClick={async () => {
                      setAcceptingShare(true);
                      try {
                        await onAcceptIncomingShare(false);
                      } finally {
                        setAcceptingShare(false);
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-purple-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-purple-500 disabled:opacity-50"
                  >
                    {acceptingShare ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    Adicionar aos Meus Agentes
                  </button>
                </div>
              ) : (
                <span className="text-xs font-semibold text-purple-200">
                  Entre abaixo para salvar esta ficha na sua conta
                </span>
              )}
              <button
                type="button"
                onClick={onDismissIncomingShare}
                title="Dispensar"
                className="rounded-lg border border-zinc-700 p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {authLoading ? (
          <div className="flex items-center justify-center py-24 text-zinc-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-purple-400" />
            Carregando sessão...
          </div>
        ) : !user ? (
          <section className="mx-auto mt-8 max-w-2xl border-2 border-zinc-800 bg-[#18181c] p-8 text-center shadow-lg sm:p-12">
            <div className="mb-6 flex items-center justify-between border-b border-zinc-800 pb-3 text-[11px] font-bold uppercase tracking-[0.18em] text-zinc-400">
              <span>DOC. Nº OR-001</span>
              <span className="dossier-stamp-badge">ACESSO RESTRITO</span>
            </div>

            <div className="mx-auto mb-5 flex h-28 w-28 items-center justify-center">
              <img
                src="/ordo-light.png"
                alt="Ordo Realitas"
                className="ordo-logo-light h-28 w-28 object-contain"
              />
              <img
                src="/ordo-dark.png"
                alt="Ordo Realitas"
                className="ordo-logo-dark h-28 w-28 object-contain"
              />
            </div>

            <div className="text-xs font-bold uppercase tracking-[0.22em] text-zinc-400">
              ORDO REALITAS
            </div>
            <h2 className="mt-2 text-3xl font-black uppercase tracking-wide text-white">
              Arquivo de Agentes
            </h2>
            <div className="mx-auto my-4 h-[1.5px] w-24 bg-zinc-700" />
            <p className="mx-auto max-w-lg text-sm leading-relaxed text-zinc-300">
              Sistema de dossiês de Ordem Paranormal com catálogo completo do
              Livro Base 1.3, Sobrevivendo ao Horror e Arquivos Secretos —
              origens, trilhas, poderes, rituais com símbolos oficiais, armas,
              modificações e maldições.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3">
              <button
                type="button"
                disabled={signingIn}
                onClick={handleLogin}
                className="inline-flex cursor-pointer items-center gap-3 bg-white px-7 py-3.5 text-sm font-bold uppercase tracking-wider text-zinc-950 transition hover:opacity-90 disabled:opacity-60"
              >
                {signingIn ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
                    />
                  </svg>
                )}
                {isFirebaseConfigured
                  ? 'Entrar com Google'
                  : 'Entrar no Modo Local'}
              </button>
            </div>
            {authError && (
              <p className="mt-3 text-xs text-rose-500">{authError}</p>
            )}

            <div className="mt-8 border-t border-zinc-800 pt-3 text-[11px] italic tracking-[0.2em] text-zinc-400">
              EMITIDO PELA ORDO REALITAS // USO INTERNO
            </div>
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
              <div className="grid w-full grid-cols-2 gap-2.5 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={importingFile}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-sm font-bold text-zinc-200 transition hover:border-purple-500/60 hover:text-white disabled:opacity-50"
                >
                  {importingFile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Upload className="h-4 w-4 text-purple-400" />
                  )}
                  Subir Ficha
                </button>
                <button
                  type="button"
                  onClick={onOpenCreate}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-purple-600 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-purple-500"
                >
                  <Plus className="h-4 w-4" />
                  Novo Agente
                </button>
              </div>
            </div>

            {importError && (
              <div className="flex items-center justify-between rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                <span>{importError}</span>
                <button
                  type="button"
                  onClick={() => setImportError('')}
                  className="rounded p-1 hover:bg-rose-500/20"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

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
                  Clique em &ldquo;Novo Agente&rdquo; para criar sua primeira
                  ficha de Ordem Paranormal.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {sheets.map((sheet) => {
                  const sepLvl = Boolean(
                    sheet.separateLevelAndNex ?? sheet.useHorrorRules
                  );

                  return (
                    <div
                      key={sheet.id}
                      className="group flex flex-col justify-between overflow-hidden rounded-xl border-2 border-zinc-800 bg-[#18181c] transition hover:border-purple-500/70"
                    >
                      {/* Cabeçalho de Dossiê (DOC. Nº AG-XXXXXX + Patente) */}
                      <div className="flex items-center justify-between gap-2 border-b border-zinc-800 bg-zinc-900/60 px-4 py-2 text-[10px] font-bold uppercase tracking-[0.16em]">
                        <span className="font-mono-code text-zinc-400">
                          DOC. Nº{' '}
                          <strong className="text-zinc-200">
                            {sheet.agentCode || 'AG-000000'}
                          </strong>
                        </span>
                        <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 text-[9px] tracking-wider text-zinc-300">
                          {sheet.className === 'Sobrevivente'
                            ? `Estágio ${sheet.stage ?? 1}`
                            : sheet.rank || 'Recruta'}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col gap-3.5 p-4 text-left">
                        <div className="flex items-start gap-3.5">
                          {/* Foto 3x4 estilo pasta confidencial */}
                          <div className="relative h-24 w-[74px] shrink-0 overflow-hidden rounded border border-zinc-700 bg-zinc-900">
                            {sheet.avatarUrl ? (
                              <img
                                src={sheet.avatarUrl}
                                alt={sheet.name}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-zinc-500">
                                <User className="h-7 w-7" />
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div>
                              <h3 className="font-typewriter truncate text-lg font-extrabold leading-tight text-white">
                                {sheet.name}
                              </h3>
                              <p className="mt-0.5 truncate text-xs text-zinc-400">
                                <strong className="text-zinc-200">
                                  {sheet.className}
                                </strong>
                                {sheet.trailName ? ` · ${sheet.trailName}` : ''}
                              </p>
                              {sheet.origin && (
                                <p className="truncate text-[11px] text-zinc-500">
                                  Origem: {sheet.origin}
                                </p>
                              )}
                            </div>

                            {/* Badges de NEX / Nível / Estágio */}
                            <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px] font-bold">
                              {sheet.className === 'Sobrevivente' ? (
                                <span className="rounded border border-purple-500/40 bg-purple-600/15 px-1.5 py-0.5 text-purple-300">
                                  ESTÁGIO {sheet.stage ?? 1}
                                </span>
                              ) : (
                                <>
                                  {sepLvl && (
                                    <span className="rounded border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 text-cyan-300">
                                      NÍV {sheet.level}
                                    </span>
                                  )}
                                  <span className="rounded border border-purple-500/40 bg-purple-600/15 px-1.5 py-0.5 text-purple-300">
                                    NEX {sheet.nex}%
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between border-t border-zinc-800/80 bg-zinc-900/40 px-3 py-2">
                        <button
                          type="button"
                          onClick={() => onSelectSheet(sheet.id)}
                          className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold uppercase tracking-wider text-purple-400 transition hover:bg-purple-600/20 hover:text-purple-300"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          Abrir Ficha
                        </button>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => downloadSheetJson(sheet)}
                            title="Baixar ficha"
                            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-purple-600/20 hover:text-purple-300"
                          >
                            <Download className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareCopy(sheet)}
                            title={
                              copiedId === sheet.id
                                ? 'Link copiado!'
                                : 'Compartilhar link para outra pessoa copiar esta ficha'
                            }
                            className={`rounded-lg p-1.5 transition ${
                              copiedId === sheet.id
                                ? 'bg-emerald-500/15 text-emerald-400'
                                : 'text-zinc-500 hover:bg-purple-600/20 hover:text-purple-300'
                            }`}
                          >
                            {copiedId === sheet.id ? (
                              <Check className="h-3.5 w-3.5" />
                            ) : (
                              <Share2 className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicateSheet(sheet)}
                            title="Duplicar ficha"
                            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-purple-600/20 hover:text-purple-300"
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
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
