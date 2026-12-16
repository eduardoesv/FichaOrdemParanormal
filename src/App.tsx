import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AgentsHome } from './components/AgentsHome';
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

const LAST_SHEET_KEY = 'ficha_ordem_active_sheet_id';

function readInitialSheetId(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('agente')?.trim();
    if (fromUrl) return fromUrl;
    return sessionStorage.getItem(LAST_SHEET_KEY)?.trim() || null;
  } catch {
    return null;
  }
}

function syncSheetIdToUrl(sheetId: string | null): void {
  try {
    const url = new URL(window.location.href);
    if (sheetId) {
      url.searchParams.set('agente', sheetId);
      sessionStorage.setItem(LAST_SHEET_KEY, sheetId);
    } else {
      url.searchParams.delete('agente');
      sessionStorage.removeItem(LAST_SHEET_KEY);
    }
    window.history.replaceState({}, '', url.pathname + url.search);
  } catch {
    // ignore
  }
}

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [sheets, setSheets] = useState<AgentSheet[]>([]);
  const [sheetsLoading, setSheetsLoading] = useState(false);
  const [sheetsError, setSheetsError] = useState('');

  const [selectedSheetId, setSelectedSheetIdState] = useState<string | null>(
    readInitialSheetId
  );
  const [activeSheet, setActiveSheet] = useState<AgentSheet | null>(null);
  const [activeSheetLoading, setActiveSheetLoading] = useState(false);

  const selectSheet = (id: string | null) => {
    setSelectedSheetIdState(id);
    syncSheetIdToUrl(id);
  };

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
          selectSheet(null);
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
    selectSheet(created.id);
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
      selectSheet(null);
    }
  };

  if (selectedSheetId) {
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
        onBack={() => selectSheet(null)}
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
        selectSheet(null);
        await signOutUser();
      }}
      onCreateSheet={handleCreateSheet}
      onDuplicateSheet={handleDuplicateSheet}
      onDeleteSheet={handleDeleteSheet}
      onSelectSheet={(id) => selectSheet(id)}
    />
  );
}

export default App;
