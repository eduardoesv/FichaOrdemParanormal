import { createDefaultSkills } from '../data/catalog';
import type { AgentSheet, UserProfile } from '../types';

function slugFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'agente'
  );
}

export function downloadSheetJson(sheet: AgentSheet): void {
  const payload = {
    format: 'ficha-ordem-paranormal',
    version: 1,
    exportedAt: new Date().toISOString(),
    sheet,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ficha-${slugFilename(sheet.name)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function normalizeImportedSheet(
  raw: unknown,
  user: UserProfile
): AgentSheet {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Arquivo JSON inválido.');
  }
  const container = raw as Record<string, unknown>;
  const candidate = (
    container.sheet && typeof container.sheet === 'object'
      ? container.sheet
      : container.kind === 'ordem' &&
          container.ordemData &&
          typeof container.ordemData === 'object'
        ? {
            ...(container.ordemData as Record<string, unknown>),
            name:
              typeof container.name === 'string'
                ? container.name
                : (container.ordemData as Record<string, unknown>).name,
          }
        : container
  ) as Partial<AgentSheet>;

  if (!candidate.name || typeof candidate.name !== 'string') {
    throw new Error('O arquivo não contém uma ficha válida (campo "name" ausente).');
  }

  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    ...(typeof candidate.agentCode === 'string' && candidate.agentCode.trim()
      ? { agentCode: candidate.agentCode.trim() }
      : {}),
    ownerUid: user.uid,
    ownerName: user.displayName,
    name: candidate.name.trim(),
    playerName: candidate.playerName?.trim() || user.displayName,
    avatarUrl: typeof candidate.avatarUrl === 'string' ? candidate.avatarUrl : '',
    origin: typeof candidate.origin === 'string' ? candidate.origin : '',
    className: typeof candidate.className === 'string' ? candidate.className : 'Combatente',
    trailName: typeof candidate.trailName === 'string' ? candidate.trailName : '',
    useDetermination: Boolean(
      candidate.useDetermination ?? candidate.useHorrorRules ?? false
    ),
    separateLevelAndNex: Boolean(
      candidate.separateLevelAndNex ?? candidate.useHorrorRules ?? false
    ),
    useHorrorRules: Boolean(
      candidate.useHorrorRules ??
        candidate.useDetermination ??
        candidate.separateLevelAndNex ??
        false
    ),
    level: typeof candidate.level === 'number' ? candidate.level : 1,
    stage: typeof candidate.stage === 'number' ? candidate.stage : undefined,
    nex: typeof candidate.nex === 'number' ? candidate.nex : 5,
    pePerTurn: typeof candidate.pePerTurn === 'number' ? candidate.pePerTurn : 1,
    movementMeters:
      typeof candidate.movementMeters === 'number' ? candidate.movementMeters : 9,
    attributes: {
      agi: candidate.attributes?.agi ?? 1,
      for: candidate.attributes?.for ?? 1,
      int: candidate.attributes?.int ?? 1,
      pre: candidate.attributes?.pre ?? 1,
      vig: candidate.attributes?.vig ?? 1,
    },
    hp: {
      current: candidate.hp?.current ?? 20,
      max: candidate.hp?.max ?? 20,
    },
    pe: {
      current: candidate.pe?.current ?? 2,
      max: candidate.pe?.max ?? 2,
    },
    san: {
      current: candidate.san?.current ?? 12,
      max: candidate.san?.max ?? 12,
    },
    pd: {
      current: candidate.pd?.current ?? 6,
      max: candidate.pd?.max ?? 6,
    },
    defenseEquip: typeof candidate.defenseEquip === 'number' ? candidate.defenseEquip : 0,
    defenseOther: typeof candidate.defenseOther === 'number' ? candidate.defenseOther : 0,
    protectionText:
      typeof candidate.protectionText === 'string' ? candidate.protectionText : '',
    resistancesText:
      typeof candidate.resistancesText === 'string' ? candidate.resistancesText : '',
    proficienciesText:
      typeof candidate.proficienciesText === 'string' ? candidate.proficienciesText : '',
    skills:
      Array.isArray(candidate.skills) && candidate.skills.length > 0
        ? candidate.skills
        : createDefaultSkills(),
    attacks: Array.isArray(candidate.attacks) ? candidate.attacks : [],
    abilities: Array.isArray(candidate.abilities) ? candidate.abilities : [],
    rituals: Array.isArray(candidate.rituals) ? candidate.rituals : [],
    ritualDTMod: typeof candidate.ritualDTMod === 'number' ? candidate.ritualDTMod : 0,
    prestigePoints:
      typeof candidate.prestigePoints === 'number' ? candidate.prestigePoints : 0,
    rank: candidate.rank ?? 'Recruta',
    creditLimit: candidate.creditLimit ?? 'Baixo',
    itemLimits:
      Array.isArray(candidate.itemLimits) && candidate.itemLimits.length === 4
        ? (candidate.itemLimits as [number, number, number, number])
        : [2, 0, 0, 0],
    loadMod: typeof candidate.loadMod === 'number' ? candidate.loadMod : 0,
    inventory: Array.isArray(candidate.inventory) ? candidate.inventory : [],
    description: {
      notes: candidate.description?.notes ?? '',
      appearance: candidate.description?.appearance ?? '',
      personality: candidate.description?.personality ?? '',
      history: candidate.description?.history ?? '',
      objective: candidate.description?.objective ?? '',
    },
    accent: candidate.accent ?? 'purple',
    createdAt: now,
    updatedAt: now,
  };
}

export async function parseImportedSheetFile(file: File): Promise<unknown> {
  const text = await file.text();
  return JSON.parse(text);
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(b64: string): string {
  const padded = b64.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const bin = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function buildShareCopyLink(
  sheet: AgentSheet,
  useCloudId: boolean
): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  if (useCloudId) {
    return `${base}?importar=${encodeURIComponent(sheet.id)}`;
  }
  // No Modo Local, embute os dados da ficha na URL (omite data:image para manter o link curto)
  const lightCopy: AgentSheet = {
    ...sheet,
    avatarUrl: sheet.avatarUrl.startsWith('data:') ? '' : sheet.avatarUrl,
  };
  const encoded = toBase64Url(JSON.stringify(lightCopy));
  return `${base}?importarData=${encoded}`;
}

export function decodeShareDataParam(encoded: string): Partial<AgentSheet> {
  const jsonStr = fromBase64Url(encoded);
  return JSON.parse(jsonStr) as Partial<AgentSheet>;
}
