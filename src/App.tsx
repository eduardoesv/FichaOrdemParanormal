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
  saveAgentSheet,
  subscribeSheet,
  subscribeUserSheets,
  type CreateAgentParams,
} from './services/sheets';
import type { AgentSheet, UserProfile } from './types';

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
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [sheets, setSheets] = useState<AgentSheet[]>([]);
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [sheetsError, setSheetsError] = useState('');

  const [route, setRoute] = useState<RouteState>(readRouteFromUrl);
  const [activeSheet, setActiveSheet] = useState<AgentSheet | null>(null);
  const [activeSheetLoading, setActiveSheetLoading] = useState(false);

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
        }
      },
      () => {
        setActiveSheetLoading(false);
      }
    );
  }, [selectedSheetId]);

  const handleCreateSheet = async (params: CreateAgentParams) => {
    if (!user) return;
    const created = await createAgentSheet(user, params);
    // Substitui a tela de criação pela ficha criada (assim "Voltar" vai direto pra lista de agentes!)
    navigate({ view: 'sheet', sheetId: created.id }, true);
  };

  const handleDuplicateSheet = async (sheet: AgentSheet) => {
    if (!user) return;
    const copy: AgentSheet = {
      ...sheet,
      id: crypto.randomUUID(),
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

  if (route.view === 'sheet') {
    if (activeSheetLoading || !activeSheet) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#111114] text-zinc-300">
          <div className="flex items-center gap-3">
            <Loader2 className="h-6 w-6 animate-spin text-purple-400" />
            <span className="text-sm">Carregando ficha do agente...</span>
          </div>
        </div>
      );
    }

    const isOwner = Boolean(user && activeSheet.ownerUid === user.uid);
    return (
      <SheetPage
        sheet={activeSheet}
        readOnly={!isOwner}
        onSave={saveAgentSheet}
        onBack={() => navigate({ view: 'home' })}
      />
    );
  }

  if (route.view === 'create' && user) {
    return (
      <CreateAgentPage
        defaultPlayerName={user.displayName}
        onCancel={() => navigate({ view: 'home' })}
        onCreate={handleCreateSheet}
      />
    );
  }

  return (
    <AgentsHome
      user={user}
      authLoading={authLoading}
      sheets={sheets}
      sheetsLoading={sheetsLoading}
      sheetsError={sheetsError}
      onSignIn={async () => {
        await signInWithGoogle();
      }}
      onSignOut={async () => {
        navigate({ view: 'home' }, true);
        await signOutUser();
      }}
      onOpenCreate={() => navigate({ view: 'create' })}
      onDuplicateSheet={handleDuplicateSheet}
      onDeleteSheet={handleDeleteSheet}
      onSelectSheet={(id) => navigate({ view: 'sheet', sheetId: id })}
    />
  );
}

export default App;
