import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { CLASSES, createDefaultSkills, ORIGENS } from '../data/catalog';
import type { AgentSheet, UserProfile } from '../types';
import { applyAutomaticProgression } from '../utils/progression';
import { db, isFirebaseConfigured } from './firebase';

const AGENTS_COLLECTION = 'agents';
const LOCAL_AGENTS_KEY = 'ficha_ordem_agents_v1';

const localListeners = new Set<() => void>();

function readLocalAgents(): Record<string, AgentSheet> {
  try {
    const raw = localStorage.getItem(LOCAL_AGENTS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, AgentSheet>) : {};
  } catch {
    return {};
  }
}

function writeLocalAgents(map: Record<string, AgentSheet>): void {
  localStorage.setItem(LOCAL_AGENTS_KEY, JSON.stringify(map));
  localListeners.forEach((fn) => fn());
}

export function subscribeUserSheets(
  uid: string,
  onUpdate: (sheets: AgentSheet[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, AGENTS_COLLECTION),
      where('ownerUid', '==', uid)
    );
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as AgentSheet), id: d.id }))
          .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
        onUpdate(list);
      },
      (err) => onError?.(err)
    );
  }

  const emit = () => {
    const list = Object.values(readLocalAgents())
      .filter((s) => s.ownerUid === uid)
      .sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
    onUpdate(list);
  };
  localListeners.add(emit);
  emit();

  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_AGENTS_KEY) emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    localListeners.delete(emit);
    window.removeEventListener('storage', onStorage);
  };
}

export function subscribeSheet(
  sheetId: string,
  onUpdate: (sheet: AgentSheet | null) => void,
  onError?: (err: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    return onSnapshot(
      doc(db, AGENTS_COLLECTION, sheetId),
      (snap) => {
        if (!snap.exists()) {
          onUpdate(null);
          return;
        }
        onUpdate({ ...(snap.data() as AgentSheet), id: snap.id });
      },
      (err) => onError?.(err)
    );
  }

  const emit = () => {
    const all = readLocalAgents();
    onUpdate(all[sheetId] ?? null);
  };
  localListeners.add(emit);
  emit();

  const onStorage = (e: StorageEvent) => {
    if (e.key === LOCAL_AGENTS_KEY) emit();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    localListeners.delete(emit);
    window.removeEventListener('storage', onStorage);
  };
}

export interface CreateAgentParams {
  name: string;
  playerName?: string;
  avatarUrl?: string;
  origin: string;
  className: string;
  trailName: string;
  useDetermination: boolean;
  separateLevelAndNex: boolean;
  nex: number;
  level: number;
  stage?: number;
  attributes?: {
    agi: number;
    for: number;
    int: number;
    pre: number;
    vig: number;
  };
}

function randomSixDigitCode(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `AG-${num}`;
}

export async function generateUniqueAgentCode(): Promise<string> {
  if (isFirebaseConfigured && db) {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = randomSixDigitCode();
      try {
        const q = query(
          collection(db, AGENTS_COLLECTION),
          where('agentCode', '==', candidate)
        );
        const snap = await getDocs(q);
        if (snap.empty) return candidate;
      } catch {
        return candidate;
      }
    }
    return randomSixDigitCode();
  }

  const existing = new Set(
    Object.values(readLocalAgents())
      .map((s) => s.agentCode)
      .filter(Boolean)
  );
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = randomSixDigitCode();
    if (!existing.has(candidate)) return candidate;
  }
  return randomSixDigitCode();
}

export async function createAgentSheet(
  user: UserProfile,
  params: CreateAgentParams
): Promise<AgentSheet> {
  const id = crypto.randomUUID();
  const agentCode = await generateUniqueAgentCode();
  const now = Date.now();
  const cls = CLASSES.find((c) => c.name === params.className) ?? CLASSES[0];
  const orig = ORIGENS.find((o) => o.name === params.origin);
  const attrs = params.attributes ?? { agi: 1, for: 1, int: 1, pre: 1, vig: 1 };
  const isSurvivor = params.className === 'Sobrevivente';
  const stage = isSurvivor ? Math.max(1, Math.min(5, params.stage ?? 1)) : 1;

  const steps = isSurvivor
    ? Math.max(0, stage - 1)
    : params.separateLevelAndNex
      ? Math.max(0, params.level - 1)
      : Math.max(0, Math.floor(params.nex / 5) - 1);

  const maxHp = isSurvivor
    ? Math.max(1, cls.pvInitial + attrs.vig + steps * cls.pvPerLevel)
    : Math.max(1, cls.pvInitial + attrs.vig + steps * (cls.pvPerLevel + attrs.vig));
  const maxPe = isSurvivor
    ? Math.max(1, cls.peInitial + attrs.pre + steps * cls.pePerLevel)
    : Math.max(1, cls.peInitial + attrs.pre + steps * (cls.pePerLevel + attrs.pre));
  const maxSan = Math.max(1, cls.sanInitial + steps * cls.sanPerLevel);
  const maxPd = isSurvivor
    ? Math.max(1, cls.pdInitial + attrs.pre + steps * cls.pdPerLevel)
    : Math.max(1, cls.pdInitial + attrs.pre + steps * (cls.pdPerLevel + attrs.pre));

  const abilities = [];
  if (orig?.powerName) {
    abilities.push({
      id: crypto.randomUUID(),
      name: `Origem - ${orig.powerName}`,
      category: 'Origem',
      cost: '',
      description: orig.powerDescription,
      source: orig.source,
      active: true,
    });
  }

  const defaultSkills = createDefaultSkills();
  if (orig?.fixedSkills?.length) {
    // Só marca as perícias fixas; as "à escolha" (Amnésico, Profetizado,
    // Ferido por Ritual, Treinado pela Hell Hunters) ficam para o jogador.
    for (const sk of defaultSkills) {
      if (orig.fixedSkills.includes(sk.name)) {
        sk.training = 5;
      }
    }
  }

  const sheet: AgentSheet = {
    id,
    agentCode,
    ownerUid: user.uid,
    ownerName: user.displayName,
    name: params.name.trim(),
    playerName: params.playerName?.trim() || user.displayName,
    avatarUrl: params.avatarUrl?.trim() || '',
    origin: params.origin,
    className: params.className,
    trailName: params.trailName,
    useDetermination: params.useDetermination,
    separateLevelAndNex: params.separateLevelAndNex,
    useHorrorRules: params.useDetermination || params.separateLevelAndNex,
    level: isSurvivor ? 0 : params.level,
    stage: isSurvivor ? stage : undefined,
    nex: isSurvivor ? 0 : params.nex,
    pePerTurn: isSurvivor
      ? 1
      : Math.max(
          1,
          params.separateLevelAndNex ? params.level : Math.floor(params.nex / 5)
        ),
    movementMeters: 9,
    attributes: attrs,
    hp: { current: maxHp, max: maxHp },
    pe: { current: maxPe, max: maxPe },
    san: { current: maxSan, max: maxSan },
    pd: { current: maxPd, max: maxPd },
    defenseEquip: 0,
    defenseOther: 0,
    protectionText: '',
    resistancesText: '',
    proficienciesText: cls.proficiencies,
    skills: defaultSkills,
    attacks: [],
    abilities,
    rituals: [],
    ritualDTMod: 0,
    prestigePoints: 0,
    rank: 'Recruta',
    creditLimit: 'Baixo',
    itemLimits: [2, 0, 0, 0],
    loadMod: 0,
    inventory: [],
    description: {
      notes: '',
      appearance: '',
      personality: '',
      history: '',
      objective: '',
    },
    accent: 'purple',
    createdAt: now,
    updatedAt: now,
  };

  const finalSheet = applyAutomaticProgression(sheet);
  await saveAgentSheet(finalSheet);
  return finalSheet;
}

export async function getSheetOnce(sheetId: string): Promise<AgentSheet | null> {
  if (isFirebaseConfigured && db) {
    const snap = await getDoc(doc(db, AGENTS_COLLECTION, sheetId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as AgentSheet), id: snap.id };
  }
  const all = readLocalAgents();
  return all[sheetId] ?? null;
}

export async function saveAgentSheet(sheet: AgentSheet): Promise<void> {
  const sanitized = JSON.parse(
    JSON.stringify({ ...sheet, updatedAt: Date.now() })
  ) as AgentSheet;

  if (isFirebaseConfigured && db) {
    await setDoc(doc(db, AGENTS_COLLECTION, sanitized.id), sanitized);
    return;
  }

  const all = readLocalAgents();
  all[sanitized.id] = sanitized;
  writeLocalAgents(all);
}

export async function deleteAgentSheet(sheetId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, AGENTS_COLLECTION, sheetId));
    return;
  }

  const all = readLocalAgents();
  delete all[sheetId];
  writeLocalAgents(all);
}
