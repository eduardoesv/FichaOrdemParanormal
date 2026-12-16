import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AgentsHome } from './components/AgentsHome';
import { CreateAgentPage } from './components/CreateAgentPage';
import { SheetPage } from './components/SheetPage';
import {
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
} from './services/firebase';
import {
  createAgentSheet,
  deleteAgentSheet,
  generateUniqueAgentCode,
  getSheetOnce,
  saveAgentSheet,
  subscribeSheet,
  subscribeUserSheets,
  type CreateAgentParams,
} from './services/sheets';
import type { AgentSheet, UserProfile } from './types';
import {
  decodeShareDataParam,
  normalizeImportedSheet,
} from './utils/sheetTransfer';

type RouteState =
  | { view: 'home' }
  | { view: 'create' }
  | { view: 'sheet'; sheetId: string };

function readRouteFromUrl(): RouteState {
  try {
    const params = new URLSearchParams(window.location.search);
    const agente = params.get('agente')?.trim();
    if (agente) return { view: 'sheet', sheetId: agente };
    if (params.get('novo') === '1') return { view: 'create' };
    return { view: 'home' };
  } catch {
    return { view: 'home' };
  }
}

function buildUrlForRoute(route: RouteState): string {
  const url = new URL(window.location.href);
  url.searchParams.delete('agente');
  url.searchParams.delete('novo');
  if (route.view === 'sheet') {
    url.searchParams.set('agente', route.sheetId);
  } else if (route.view === 'create') {
    url.searchParams.set('novo', '1');
  }
  return url.pathname + url.search;
}

export function App() {
  const [dossierTheme, setDossierTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('ficha_ordem_dossier_theme') === 'dark'
        ? 'dark'
        : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    document.documentElement.dataset.dossierTheme = dossierTheme;
    try {
      localStorage.setItem('ficha_ordem_dossier_theme', dossierTheme);
    } catch {
      // ignore
    }
  }, [dossierTheme]);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [sheets, setSheets] = useState<AgentSheet[]>([]);
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [sheetsError, setSheetsError] = useState('');

  const [route, setRoute] = useState<RouteState>(readRouteFromUrl);
  const [activeSheet, setActiveSheet] = useState<AgentSheet | null>(null);
  const [activeSheetLoading, setActiveSheetLoading] = useState(false);

  // Estado de ficha compartilhada via ?importar=<id> ou ?importarData=<base64>
  const [incomingShare, setIncomingShare] = useState<Partial<AgentSheet> | null>(
    null
  );
  const [incomingShareLoading, setIncomingShareLoading] = useState(false);
  const [incomingShareError, setIncomingShareError] = useState('');

  const clearImportParamsFromUrl = () => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('importar');
      url.searchParams.delete('importarData');
      const cleanHash = url.hash.startsWith('#importarData=') ? '' : url.hash;
      window.history.replaceState(route, '', url.pathname + url.search + cleanHash);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(
      window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
    );
    const importId = params.get('importar')?.trim();
    const importData = (
      hashParams.get('importarData') || params.get('importarData')
    )?.trim();

    if (importData) {
      try {
        const decoded = decodeShareDataParam(importData);
        setIncomingShare(decoded);
        setIncomingShareError('');
      } catch {
        setIncomingShareError('Link de ficha compartilhada inválido ou corrompido.');
      }
      return;
    }

    if (importId) {
      setIncomingShareLoading(true);
      setIncomingShareError('');
      getSheetOnce(importId)
        .then((found) => {
          if (!found) {
            setIncomingShareError(
              'Não foi possível encontrar essa ficha compartilhada.'
            );
          } else {
            setIncomingShare(found);
          }
        })
        .catch(() => {
          setIncomingShareError('Erro ao carregar a ficha compartilhada.');
        })
        .finally(() => {
          setIncomingShareLoading(false);
        });
    }
  }, []);

  const navigate = (next: RouteState, replace = false) => {
    setRoute(next);
    try {
      const targetUrl = buildUrlForRoute(next);
      const currentUrl = window.location.pathname + window.location.search;
      if (targetUrl !== currentUrl) {
        if (replace) {
          window.history.replaceState(next, '', targetUrl);
        } else {
          window.history.pushState(next, '', targetUrl);
        }
      }
    } catch {
      // ignore
    }
  };

  // Sincroniza botões Voltar / Avançar do navegador e atalhos (Alt+← / Alt+→ / botão do mouse)
  useEffect(() => {
    const handlePopState = () => {
      setRoute(readRouteFromUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    return subscribeAuth((u) => {
      setUser(u);
      setAuthLoading(false);
      if (!u) {
        setSheets([]);
      }
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    setSheetsLoading(true);
    setSheetsError('');
    return subscribeUserSheets(
      user.uid,
      (list) => {
        setSheets(list);
        setSheetsLoading(false);
        setSheetsError('');
      },
      (err) => {
        setSheetsLoading(false);
        setSheetsError(
          `Erro no Firestore: ${err.message || 'verifique se o Cloud Firestore e as Regras foram configurados.'}`
        );
      }
    );
  }, [user]);

  const selectedSheetId = route.view === 'sheet' ? route.sheetId : null;

  useEffect(() => {
    if (!selectedSheetId) {
      setActiveSheet(null);
      setActiveSheetLoading(false);
      return;
    }

    setActiveSheetLoading(true);
    return subscribeSheet(
      selectedSheetId,
      (doc) => {
        setActiveSheet(doc);
        setActiveSheetLoading(false);
        if (!doc) {
          navigate({ view: 'home' }, true);
        } else if (!doc.agentCode && user && doc.ownerUid === user.uid) {
          void generateUniqueAgentCode().then((code) => {
            void saveAgentSheet({ ...doc, agentCode: code });
          });
        }
      },
      () => {
        setActiveSheetLoading(false);
      }
    );
  }, [selectedSheetId, user]);

  const handleCreateSheet = async (params: CreateAgentParams) => {
    if (!user) return;
    const created = await createAgentSheet(user, params);
    // Substitui a tela de criação pela ficha criada (assim "Voltar" vai direto pra lista de agentes!)
    navigate({ view: 'sheet', sheetId: created.id }, true);
  };

  const handleImportSheetRaw = async (raw: unknown) => {
    if (!user) return;
    const normalized = normalizeImportedSheet(raw, user);
    const agentCode = normalized.agentCode || (await generateUniqueAgentCode());
    const finalSheet = { ...normalized, agentCode };
    await saveAgentSheet(finalSheet);
    navigate({ view: 'sheet', sheetId: finalSheet.id });
  };

  const handleAcceptIncomingShare = async (updateExisting = false) => {
    if (!user || !incomingShare) return;
    const existing =
      updateExisting && incomingShare.id
        ? sheets.find((s) => s.id === incomingShare.id)
        : undefined;
    const normalized = normalizeImportedSheet(incomingShare, user);
    const agentCode = existing
      ? existing.agentCode || normalized.agentCode || (await generateUniqueAgentCode())
      : await generateUniqueAgentCode();
    const finalSheet: AgentSheet = existing
      ? {
          ...normalized,
          id: existing.id,
          agentCode,
          createdAt: existing.createdAt,
          avatarUrl: normalized.avatarUrl || existing.avatarUrl,
        }
      : { ...normalized, agentCode };
    await saveAgentSheet(finalSheet);
    setIncomingShare(null);
    clearImportParamsFromUrl();
    navigate({ view: 'sheet', sheetId: finalSheet.id });
  };

  const handleDismissIncomingShare = () => {
    setIncomingShare(null);
    setIncomingShareError('');
    clearImportParamsFromUrl();
  };

  const handleDuplicateSheet = async (sheet: AgentSheet) => {
    if (!user) return;
    const agentCode = await generateUniqueAgentCode();
    const copy: AgentSheet = {
      ...sheet,
      id: crypto.randomUUID(),
      agentCode,
      ownerUid: user.uid,
      ownerName: user.displayName,
      name: `${sheet.name} (Cópia)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await saveAgentSheet(copy);
  };

  const handleDeleteSheet = async (sheet: AgentSheet) => {
    const confirmed = window.confirm(
      `Excluir permanentemente a ficha de "${sheet.name}"?`
    );
    if (!confirmed) return;
    await deleteAgentSheet(sheet.id);
    if (selectedSheetId === sheet.id) {
      navigate({ view: 'home' }, true);
    }
  };

  const activeDocLabel =
    route.view === 'sheet' && activeSheet?.agentCode
      ? `ORDO REALITAS // DOC. Nº ${activeSheet.agentCode}`
      : 'ORDO REALITAS // ARQUIVO DE AGENTES';

  const ribbon = (
    <div className="dossier-top-ribbon">
      <div className="flex items-center gap-3">
        <span className="dossier-stamp-badge">CONFIDENCIAL</span>
        <span className="hidden sm:inline">{activeDocLabel}</span>
      </div>
      <button
        type="button"
        className="dossier-theme-toggle"
        onClick={() => setDossierTheme((t) => (t === 'light' ? 'dark' : 'light'))}
      >
        {dossierTheme === 'light' ? '☾ Arquivo Escuro' : '☀ Papel Dossiê'}
      </button>
    </div>
  );

  if (route.view === 'sheet') {
    if (activeSheetLoading || !activeSheet) {
      return (
        <>
          {ribbon}
          <div className="flex min-h-screen items-center justify-center bg-[#111114] text-zinc-300">
            <div className="flex items-center gap-3">
              <Loader2 className="h-6 w-6 animate-spin text-purple-400" />
              <span className="text-sm">Carregando ficha do agente...</span>
            </div>
          </div>
        </>
      );
    }

    const isOwner = Boolean(user && activeSheet.ownerUid === user.uid);
    return (
      <>
        {ribbon}
        <SheetPage
          sheet={activeSheet}
          readOnly={!isOwner}
          onSave={saveAgentSheet}
          onBack={() => navigate({ view: 'home' })}
        />
      </>
    );
  }

  if (route.view === 'create' && user) {
    return (
      <>
        {ribbon}
        <CreateAgentPage
          defaultPlayerName={user.displayName}
          onCancel={() => navigate({ view: 'home' })}
          onCreate={handleCreateSheet}
        />
      </>
    );
  }

  return (
    <>
      {ribbon}
      <AgentsHome
      user={user}
      authLoading={authLoading}
      sheets={sheets}
      sheetsLoading={sheetsLoading}
      sheetsError={sheetsError}
      incomingShare={incomingShare}
      incomingShareLoading={incomingShareLoading}
      incomingShareError={incomingShareError}
      onAcceptIncomingShare={handleAcceptIncomingShare}
      onDismissIncomingShare={handleDismissIncomingShare}
      onSignIn={async () => {
        await signInWithGoogle();
      }}
      onSignOut={async () => {
        navigate({ view: 'home' }, true);
        await signOutUser();
      }}
      onOpenCreate={() => navigate({ view: 'create' })}
      onImportSheetRaw={handleImportSheetRaw}
      onDuplicateSheet={handleDuplicateSheet}
      onDeleteSheet={handleDeleteSheet}
      onSelectSheet={(id) => navigate({ view: 'sheet', sheetId: id })}
      />
    </>
  );
}

export default App;
