import { CLASSES, HABILIDADES, ORIGENS } from '../data/catalog';
import type { AgentAbility, AgentSheet } from '../types';

export interface RuleFlags {
  useDetermination: boolean;
  separateLevelAndNex: boolean;
}

export function levelToNex(level: number): number {
  const clamped = Math.max(1, Math.min(20, Math.round(level) || 1));
  return clamped >= 20 ? 99 : clamped * 5;
}

export function nexToLevel(nex: number): number {
  const n = Math.max(0, Math.min(99, Math.round(nex) || 0));
  if (n >= 99) return 20;
  return Math.max(1, Math.min(19, Math.floor(n / 5) || 1));
}

export function getRuleFlags(sheet: AgentSheet): RuleFlags {
  return {
    useDetermination: Boolean(sheet.useDetermination ?? sheet.useHorrorRules),
    separateLevelAndNex: Boolean(sheet.separateLevelAndNex ?? sheet.useHorrorRules),
  };
}

/**
 * Quantos passos de progressão (0-based) o personagem possui para cálculos de PV/PE/SAN/PD.
 * - Agente NEX 5% ou Nível 1 = 0 passos (1º degrau).
 * - Agente NEX 10% ou Nível 2 = 1 passo (2º degrau).
 * - Sobrevivente Estágio 1..5 = 0..4 passos.
 */
export function getProgressionSteps(sheet: AgentSheet): number {
  const isSurvivor = sheet.className === 'Sobrevivente';
  if (isSurvivor) {
    return Math.max(0, Math.min(4, (sheet.stage ?? 1) - 1));
  }
  const { separateLevelAndNex } = getRuleFlags(sheet);
  if (separateLevelAndNex) {
    return Math.max(0, Math.min(19, (sheet.level || 1) - 1));
  }
  return Math.max(0, Math.min(19, Math.floor((sheet.nex || 5) / 5) - 1));
}

/**
 * Total de degraus (1-based) usados em habilidades como "+1 PV por 5% de NEX" ou "+1 PV por nível".
 * - NEX 5% / Nível 1 = 1
 * - NEX 50% / Nível 10 = 10
 * - Sobrevivente Estágio 1..5 = 1..5
 */
export function getProgressionTiers(sheet: AgentSheet): number {
  return getProgressionSteps(sheet) + 1;
}

// ============================================================================
// 1. ADAPTAÇÃO DE NOME E TEXTO DE HABILIDADES CONFORME REGRAS OPCIONAIS (PD / NÍVEL)
// ============================================================================
export function formatAbilityName(name: string, rules: RuleFlags): string {
  if (!rules.separateLevelAndNex) return name;
  return name
    .replace(/\bNEX\s*10%/gi, 'Nível 2')
    .replace(/\bNEX\s*40%/gi, 'Nível 8')
    .replace(/\bNEX\s*65%/gi, 'Nível 13')
    .replace(/\bNEX\s*99%/gi, 'Nível 20');
}

export function formatAbilityDescription(
  ability: Pick<AgentAbility, 'name' | 'description'>,
  rules: RuleFlags
): { text: string; adapted: boolean } {
  let text = ability.description || '';
  const original = text;
  const lowerName = ability.name.toLowerCase();

  // Adaptação oficial do Sobrevivendo ao Horror (SaHp105):
  // Na regra de PD, Cicatrizes Psicológicas substitui completamente o efeito original.
  if (lowerName.includes('cicatrizes psicológicas') || lowerName.includes('cicatrizes psicologicas')) {
    if (rules.useDetermination) {
      text =
        'Você recebe +1d20 em testes de Vontade contra efeitos de medo (incluindo Presença Perturbadora e dano mental de criaturas de Medo; veja SaHp88).';
    } else if (rules.separateLevelAndNex) {
      text = text.replace(/para cada 5% de NEX/gi, 'por Nível');
    }
    return { text, adapted: text !== original };
  }

  if (rules.useDetermination) {
    text = text
      .replace(/\bpontos de esforço\b/gi, 'Pontos de Determinação (PD)')
      .replace(/\bponto de esforço\b/gi, 'Ponto de Determinação (PD)')
      .replace(/\b(\+?\d+)\s*PE\b/g, '$1 PD')
      .replace(/\bde PE\b/g, 'de PD')
      .replace(/\bem PE\b/g, 'em PD')
      .replace(/\bperda de Sanidade\b/gi, 'perda de PD')
      .replace(/\bperde(?:r)?\s+(\d+)\s*(?:pontos? de )?Sanidade\b/gi, 'perde $1 PD');
  }

  if (rules.separateLevelAndNex) {
    text = text
      .replace(/\bpara cada 5% de NEX\b/gi, 'por Nível')
      .replace(/\ba cada 5% de NEX\b/gi, 'por Nível')
      .replace(/\bNEX\s*10%/gi, 'Nível 2')
      .replace(/\bNEX\s*40%/gi, 'Nível 8')
      .replace(/\bNEX\s*65%/gi, 'Nível 13')
      .replace(/\bNEX\s*99%/gi, 'Nível 20');
  }

  return { text, adapted: text !== original };
}

// ============================================================================
// 2. AUTOMAÇÃO PASSIVA DE HABILIDADES (BOTÃO CHIP ESTILO CRIS)
// ============================================================================
export interface PassiveBonusSummary {
  hpMax: number;
  peMax: number;
  sanMax: number;
  pdMax: number;
  pePerTurn: number;
  ritualDT: number;
  defense: number;
  load: number;
  meleeDamage: number;
  meleeExtraDice: number;
  meleeThreatBonus: number;
  unarmedDie: string | null;
  unarmedAgile: boolean;
  label: string;
}

const EMPTY_PASSIVE: PassiveBonusSummary = {
  hpMax: 0,
  peMax: 0,
  sanMax: 0,
  pdMax: 0,
  pePerTurn: 0,
  ritualDT: 0,
  defense: 0,
  load: 0,
  meleeDamage: 0,
  meleeExtraDice: 0,
  meleeThreatBonus: 0,
  unarmedDie: null,
  unarmedAgile: false,
  label: '',
};

export function getAbilityPassiveBonus(
  ability: AgentAbility,
  sheet: AgentSheet
): PassiveBonusSummary | null {
  const n = ability.name.toLowerCase();
  const tiers = getProgressionTiers(sheet);
  const steps = getProgressionSteps(sheet);
  const { useDetermination } = getRuleFlags(sheet);

  if (n.includes('cicatrizes psicológicas') || n.includes('cicatrizes psicologicas')) {
    if (useDetermination) return null;
    return { ...EMPTY_PASSIVE, sanMax: tiers, label: `+${tiers} SAN` };
  }

  if (n.includes('calejado')) {
    return { ...EMPTY_PASSIVE, hpMax: tiers, label: `+${tiers} PV` };
  }

  if (n.includes('sangue de ferro')) {
    const bonus = tiers * 2;
    return { ...EMPTY_PASSIVE, hpMax: bonus, label: `+${bonus} PV` };
  }

  if (n.includes('potencial aprimorado')) {
    const perTier = n.includes('afinidade') ? 2 : 1;
    const bonus = tiers * perTier;
    return useDetermination
      ? { ...EMPTY_PASSIVE, pdMax: bonus, label: `+${bonus} PD` }
      : { ...EMPTY_PASSIVE, peMax: bonus, label: `+${bonus} PE` };
  }

  if (n.includes('dedicação') || n.includes('dedicacao')) {
    // Universitário (OPp31): +1 PE inicial e +1 a cada NEX ímpar (15%, 25%, 35%...) +1 limite de PE/turno (não afeta DT)
    const bonusPe = 1 + Math.floor(steps / 2);
    return useDetermination
      ? { ...EMPTY_PASSIVE, pdMax: bonusPe, pePerTurn: 1, label: `+${bonusPe} PD, +1 PD/turno` }
      : { ...EMPTY_PASSIVE, peMax: bonusPe, pePerTurn: 1, label: `+${bonusPe} PE, +1 PE/turno` };
  }

  if (n.includes('encarar a morte')) {
    const perTurn = n.includes('afinidade') ? 2 : 1;
    return {
      ...EMPTY_PASSIVE,
      pePerTurn: perTurn,
      label: useDetermination ? `+${perTurn} PD/turno` : `+${perTurn} PE/turno`,
    };
  }

  if (n.includes('rituais eficientes')) {
    // Graduado (NEX 65% / Nível 13, OPp45): +5 na DT para resistir a todos os rituais
    return { ...EMPTY_PASSIVE, ritualDT: 5, label: '+5 DT Rituais' };
  }

  if (n.includes('casca grossa')) {
    return { ...EMPTY_PASSIVE, hpMax: tiers, label: `+${tiers} PV` };
  }

  if (n.includes('reflexos defensivos')) {
    return { ...EMPTY_PASSIVE, defense: 2, label: '+2 Defesa' };
  }

  if (n.includes('inventário otimizado') || n.includes('inventario otimizado')) {
    return { ...EMPTY_PASSIVE, load: 5, label: '+5 Carga' };
  }

  if (n.includes('mão pesada') || n.includes('mao pesada')) {
    return {
      ...EMPTY_PASSIVE,
      meleeDamage: 2,
      label: '+2 Dano CaC',
    };
  }

  if (n.includes('golpe pesado')) {
    return {
      ...EMPTY_PASSIVE,
      meleeExtraDice: 1,
      label: '+1 dado CaC',
    };
  }

  if (n.includes('técnica letal') || n.includes('tecnica letal')) {
    // Guerreiro NEX 10% / Nível 2 (OPp37): +2 na margem de ameaça com todos os ataques corpo a corpo
    return {
      ...EMPTY_PASSIVE,
      meleeThreatBonus: 2,
      label: '+2 Margem CaC',
    };
  }

  if (n.includes('artista marcial')) {
    const { separateLevelAndNex } = getRuleFlags(sheet);
    const isSurvivor = sheet.className === 'Sobrevivente';
    const die = isSurvivor
      ? '1d6'
      : separateLevelAndNex
        ? (sheet.level || 1) >= 14
          ? '1d10'
          : (sheet.level || 1) >= 7
            ? '1d8'
            : '1d6'
        : (sheet.nex || 5) >= 70
          ? '1d10'
          : (sheet.nex || 5) >= 35
            ? '1d8'
            : '1d6';
    return {
      ...EMPTY_PASSIVE,
      unarmedDie: die,
      unarmedAgile: true,
      label: `Desarmado ${die} (Ágil)`,
    };
  }

  if (n.includes('durão (estágio 2)') || n.includes('durao (estagio 2)')) {
    const stages = sheet.survivorOrigin
      ? sheet.survivorOrigin.stagesCompleted
      : sheet.stage ?? 1;
    const bonus = stages >= 3 ? 6 : 4;
    return { ...EMPTY_PASSIVE, hpMax: bonus, label: `+${bonus} PV` };
  }

  return null;
}

export function sumActivePassiveBonuses(sheet: AgentSheet): PassiveBonusSummary {
  const total: PassiveBonusSummary = { ...EMPTY_PASSIVE };
  for (const ab of sheet.abilities) {
    if (!ab.active) continue;
    const b = getAbilityPassiveBonus(ab, sheet);
    if (!b) continue;
    total.hpMax += b.hpMax;
    total.peMax += b.peMax;
    total.sanMax += b.sanMax;
    total.pdMax += b.pdMax;
    total.pePerTurn += b.pePerTurn;
    total.ritualDT += b.ritualDT;
    total.defense += b.defense;
    total.load += b.load;
    total.meleeDamage += b.meleeDamage;
    total.meleeExtraDice += b.meleeExtraDice;
    total.meleeThreatBonus += b.meleeThreatBonus;
    if (b.unarmedDie) total.unarmedDie = b.unarmedDie;
    if (b.unarmedAgile) total.unarmedAgile = true;
  }
  return total;
}

// ============================================================================
// 3. RECÁLCULO AUTOMÁTICO DE PV / PE / SAN / PD E HABILIDADES DE PROGRESSÃO
// ============================================================================
const SPECIAL_TRAINING_BONUS: Record<
  'Combatente' | 'Especialista' | 'Ocultista',
  { hp: number; pe: number; san: number; pd: number }
> = {
  // SaHp33: benefícios imediatos ao transitar de Sobrevivente para NEX 5%
  Combatente: { hp: 8, pe: 0, san: 0, pd: 2 },
  Especialista: { hp: 4, pe: 1, san: 4, pd: 4 },
  Ocultista: { hp: 0, pe: 2, san: 8, pd: 6 },
};

export function recalculateVitalsWithPassives(sheet: AgentSheet): AgentSheet {
  const cls = CLASSES.find((c) => c.name === sheet.className) ?? CLASSES[0];
  const survCls = CLASSES.find((c) => c.name === 'Sobrevivente');
  const isSurvivor = sheet.className === 'Sobrevivente';
  const steps = getProgressionSteps(sheet);
  const { separateLevelAndNex } = getRuleFlags(sheet);
  const passives = sumActivePassiveBonuses(sheet);

  let baseHp: number;
  let basePe: number;
  let baseSan: number;
  let basePd: number;

  if (!isSurvivor && sheet.survivorOrigin && survCls) {
    // Ex-Sobrevivente via Treinamento Especial (SaHp33):
    // Mantém os PV/PE/SAN/PD acumulados nos estágios de Sobrevivente + bônus de transição
    // + progressão da nova classe a partir de NEX 10% / Nível 2 (steps >= 1).
    const survSteps = Math.max(0, sheet.survivorOrigin.stagesCompleted - 1);
    const trans =
      SPECIAL_TRAINING_BONUS[sheet.survivorOrigin.transitionClass] ??
      SPECIAL_TRAINING_BONUS.Combatente;

    baseHp =
      survCls.pvInitial +
      sheet.attributes.vig +
      survSteps * survCls.pvPerLevel +
      trans.hp +
      steps * (cls.pvPerLevel + sheet.attributes.vig);
    basePe =
      survCls.peInitial +
      sheet.attributes.pre +
      survSteps * survCls.pePerLevel +
      trans.pe +
      steps * (cls.pePerLevel + sheet.attributes.pre);
    baseSan =
      survCls.sanInitial +
      survSteps * survCls.sanPerLevel +
      trans.san +
      steps * cls.sanPerLevel;
    basePd =
      survCls.pdInitial +
      sheet.attributes.pre +
      survSteps * survCls.pdPerLevel +
      trans.pd +
      steps * (cls.pdPerLevel + sheet.attributes.pre);
  } else {
    baseHp = isSurvivor
      ? cls.pvInitial + sheet.attributes.vig + steps * cls.pvPerLevel
      : cls.pvInitial +
        sheet.attributes.vig +
        steps * (cls.pvPerLevel + sheet.attributes.vig);
    basePe = isSurvivor
      ? cls.peInitial + sheet.attributes.pre + steps * cls.pePerLevel
      : cls.peInitial +
        sheet.attributes.pre +
        steps * (cls.pePerLevel + sheet.attributes.pre);
    baseSan = cls.sanInitial + steps * cls.sanPerLevel;
    basePd = isSurvivor
      ? cls.pdInitial + sheet.attributes.pre + steps * cls.pdPerLevel
      : cls.pdInitial +
        sheet.attributes.pre +
        steps * (cls.pdPerLevel + sheet.attributes.pre);
  }

  const nextHpMax = Math.max(1, baseHp + passives.hpMax);
  const nextPeMax = Math.max(1, basePe + passives.peMax);
  const nextSanMax = Math.max(1, baseSan + passives.sanMax);
  const nextPdMax = Math.max(1, basePd + passives.pdMax);

  const adjustCurrent = (oldCur: number, oldMax: number, newMax: number) => {
    const delta = newMax - oldMax;
    if (delta === 0) return Math.min(oldCur, newMax);
    if (delta > 0) return Math.min(newMax, oldCur + delta);
    return Math.max(0, Math.min(newMax, oldCur));
  };

  const basePePerTurn = isSurvivor
    ? 1
    : Math.max(
        1,
        separateLevelAndNex ? sheet.level || 1 : Math.floor((sheet.nex || 5) / 5)
      );
  const nextPePerTurn = basePePerTurn + passives.pePerTurn;

  return {
    ...sheet,
    pePerTurn: nextPePerTurn,
    hp: {
      current: adjustCurrent(sheet.hp.current, sheet.hp.max, nextHpMax),
      max: nextHpMax,
    },
    pe: {
      current: adjustCurrent(sheet.pe.current, sheet.pe.max, nextPeMax),
      max: nextPeMax,
    },
    san: {
      current: adjustCurrent(sheet.san.current, sheet.san.max, nextSanMax),
      max: nextSanMax,
    },
    pd: {
      current: adjustCurrent(sheet.pd.current, sheet.pd.max, nextPdMax),
      max: nextPdMax,
    },
  };
}

const CLASS_BASE_ABILITIES: Record<string, string[]> = {
  Combatente: ['ataque especial'],
  Especialista: ['eclético', 'perito'],
  Ocultista: ['escolhido pelo outro lado'],
  Sobrevivente: ['empenho', 'cicatrizado'],
};

function isClassBaseAbility(ab: AgentAbility): string | null {
  const lower = ab.name.toLowerCase();
  for (const [clsName, keywords] of Object.entries(CLASS_BASE_ABILITIES)) {
    if (ab.category === clsName && keywords.some((k) => lower.includes(k))) {
      return clsName;
    }
  }
  return null;
}

function isTrailMilestoneUnlocked(
  abilityName: string,
  isSurvivor: boolean,
  stage: number,
  separateLevelAndNex: boolean,
  progressValue: number
): boolean {
  const lower = abilityName.toLowerCase();
  if (isSurvivor) {
    if (lower.includes('estágio 2') || lower.includes('estagio 2')) return stage >= 2;
    if (lower.includes('estágio 4') || lower.includes('estagio 4')) return stage >= 4;
    return false;
  }
  if (separateLevelAndNex) {
    if (lower.includes('10%')) return progressValue >= 2;
    if (lower.includes('40%')) return progressValue >= 8;
    if (lower.includes('65%')) return progressValue >= 13;
    if (lower.includes('99%')) return progressValue >= 20;
  } else {
    if (lower.includes('10%')) return progressValue >= 10;
    if (lower.includes('40%')) return progressValue >= 40;
    if (lower.includes('65%')) return progressValue >= 65;
    if (lower.includes('99%')) return progressValue >= 99;
  }
  return false;
}

/**
 * Sincroniza automaticamente habilidades sem escolha:
 * - Origem: remove poderes de origens antigas e adiciona o poder da origem atual;
 * - Classe base: remove habilidades base de outras classes e adiciona as da classe atual;
 * - Trilha: remove habilidades de trilhas antigas (ou todas se "Sem trilha") e adiciona
 *   os marcos da trilha atual atingidos pelo NEX / Nível / Estágio.
 * Poderes escolhidos manualmente (poderes de classe, gerais, paranormais, custom) são preservados.
 */
export function syncAutomaticAbilities(sheet: AgentSheet): AgentSheet {
  const isSurvivor = sheet.className === 'Sobrevivente';
  const stage = sheet.stage ?? 1;
  const { separateLevelAndNex } = getRuleFlags(sheet);
  const progressValue = separateLevelAndNex ? sheet.level || 1 : sheet.nex || 5;

  const currentOrigin = ORIGENS.find((o) => o.name === sheet.origin);
  const expectedOriginAbilityName = currentOrigin?.powerName
    ? `Origem - ${currentOrigin.powerName}`.toLowerCase()
    : '';
  const trailPrefix = sheet.trailName ? `${sheet.trailName.toLowerCase()} (` : '';
  const targetTrailCategory = `Trilha (${sheet.className})`;

  // 1. Filtra habilidades obsoletas de Origem, Classe base antiga ou Trilha antiga/não desbloqueada
  const cleaned = sheet.abilities.filter((ab) => {
    const lowerName = ab.name.trim().toLowerCase();

    // Origem
    if (ab.category === 'Origem' || lowerName.startsWith('origem - ')) {
      if (!expectedOriginAbilityName) return false;
      return lowerName === expectedOriginAbilityName;
    }

    // Habilidade base de outra classe (preserva habilidades herdadas de ex-Sobrevivente!)
    const baseOwner = isClassBaseAbility(ab);
    if (baseOwner) {
      if (baseOwner === 'Sobrevivente' && sheet.survivorOrigin) {
        return true;
      }
      if (baseOwner !== sheet.className) return false;
      if (
        isSurvivor &&
        lowerName.includes('cicatrizado') &&
        stage < 5
      ) {
        return false;
      }
      return true;
    }

    // Trilha (preserva habilidades de trilha de Sobrevivente herdadas via Treinamento Especial!)
    if (ab.category.startsWith('Trilha (')) {
      if (ab.category === 'Trilha (Sobrevivente)' && sheet.survivorOrigin) {
        return true;
      }
      if (!sheet.trailName) return false;
      if (ab.category !== targetTrailCategory) return false;
      if (!lowerName.startsWith(trailPrefix)) return false;
      return isTrailMilestoneUnlocked(
        ab.name,
        isSurvivor,
        stage,
        separateLevelAndNex,
        progressValue
      );
    }

    // Poderes escolhidos manualmente / customizados ficam intactos
    return true;
  });

  const existingNames = new Set(
    cleaned.map((a) => a.name.trim().toLowerCase())
  );
  const toAdd: AgentAbility[] = [];

  // 2. Adiciona poder da Origem atual (se houver)
  if (currentOrigin?.powerName) {
    const fullOriginName = `Origem - ${currentOrigin.powerName}`;
    if (!existingNames.has(fullOriginName.toLowerCase())) {
      existingNames.add(fullOriginName.toLowerCase());
      toAdd.push({
        id: crypto.randomUUID(),
        name: fullOriginName,
        category: 'Origem',
        cost: '',
        description: currentOrigin.powerDescription,
        source: currentOrigin.source,
        active: true,
      });
    }
  }

  const maybeAddByCatalog = (
    predicate: (h: (typeof HABILIDADES)[number]) => boolean
  ) => {
    for (const h of HABILIDADES) {
      if (!predicate(h)) continue;
      const key = h.name.trim().toLowerCase();
      if (existingNames.has(key)) continue;
      existingNames.add(key);
      toAdd.push({
        id: crypto.randomUUID(),
        name: h.name,
        category: h.category,
        cost: '',
        description: h.description,
        source: h.source,
        active: true,
      });
    }
  };

  // 3. Adiciona habilidades base da classe atual
  if (sheet.className === 'Combatente') {
    maybeAddByCatalog(
      (h) => h.category === 'Combatente' && h.name.toLowerCase().includes('ataque especial')
    );
  } else if (sheet.className === 'Especialista') {
    maybeAddByCatalog(
      (h) =>
        h.category === 'Especialista' &&
        (h.name.toLowerCase().includes('eclético') || h.name.toLowerCase().includes('perito'))
    );
  } else if (sheet.className === 'Ocultista') {
    maybeAddByCatalog(
      (h) =>
        h.category === 'Ocultista' &&
        h.name.toLowerCase().includes('escolhido pelo outro lado')
    );
  } else if (isSurvivor) {
    maybeAddByCatalog(
      (h) => h.category === 'Sobrevivente' && h.name.toLowerCase().includes('empenho')
    );
    if (stage >= 5) {
      maybeAddByCatalog(
        (h) => h.category === 'Sobrevivente' && h.name.toLowerCase().includes('cicatrizado')
      );
    }
  }

  // 4. Adiciona habilidades de Trilha desbloqueadas (somente se uma trilha estiver selecionada)
  if (sheet.trailName) {
    maybeAddByCatalog((h) => {
      if (h.category !== targetTrailCategory) return false;
      const lower = h.name.toLowerCase();
      if (!lower.startsWith(trailPrefix)) return false;
      return isTrailMilestoneUnlocked(
        h.name,
        isSurvivor,
        stage,
        separateLevelAndNex,
        progressValue
      );
    });
  }

  if (toAdd.length === 0 && cleaned.length === sheet.abilities.length) {
    return sheet;
  }
  return {
    ...sheet,
    abilities: [...cleaned, ...toAdd],
  };
}

/**
 * Pipeline completo de progressão automática:
 * 1) Sincroniza habilidades automáticas da classe/trilha;
 * 2) Recalcula PV / PE / SAN / PD + bônus passivos ativos.
 */
export function applyAutomaticProgression(sheet: AgentSheet): AgentSheet {
  const withAbilities = syncAutomaticAbilities(sheet);
  return recalculateVitalsWithPassives(withAbilities);
}

// ============================================================================
// 4. TREINAMENTO ESPECIAL (SOBREVIVENTE ESTÁGIO 5 -> CLASSE DE AGENTE, SaHp32-33)
// ============================================================================
export function applySpecialTraining(
  sheet: AgentSheet,
  targetClass: 'Combatente' | 'Especialista' | 'Ocultista'
): AgentSheet {
  const cls = CLASSES.find((c) => c.name === targetClass) ?? CLASSES[0];
  const prevTrail = sheet.trailName;
  const stagesCompleted = Math.max(1, Math.min(5, sheet.stage ?? 5));

  // SaHp32-33: O personagem MANTÉM todas as habilidades de Sobrevivente já recebidas
  // (Empenho, Cicatrizado, Durão/Esperto/Esotérico Estágio 2), EXCETO as de Estágio 4
  // que são explicitamente substituídas ao entrar na classe correspondente:
  // - Durão (Estágio 4 - Pancada Forte) -> perdida ao virar Combatente (-1 PE em Ataque Especial)
  // - Esperto (Estágio 4 - Entendido) -> perdida ao virar Especialista (-1 PE em Perito)
  const keptAbilities = sheet.abilities.filter((ab) => {
    const n = ab.name.toLowerCase();
    if (targetClass === 'Combatente' && n.includes('pancada forte')) {
      return false;
    }
    if (targetClass === 'Especialista' && n.includes('entendido')) {
      return false;
    }
    return true;
  });

  const transitioned: AgentSheet = {
    ...sheet,
    className: targetClass,
    trailName: '',
    stage: undefined,
    survivorOrigin: {
      stagesCompleted,
      trailName: prevTrail,
      transitionClass: targetClass,
    },
    level: 1,
    nex: 5,
    proficienciesText: cls.proficiencies,
    abilities: keptAbilities,
  };

  // Adiciona habilidades base da nova classe e recalcula PV/PE/SAN/PD somando sobre o acumulado
  const synced = applyAutomaticProgression(transitioned);

  // Aplica as alterações oficiais herdadas do Estágio 4 da trilha de Sobrevivente (SaHp32-33)
  const updatedAbilities = synced.abilities.map((ab) => {
    const lower = ab.name.toLowerCase();
    if (
      prevTrail === 'Esotérico' &&
      targetClass === 'Ocultista' &&
      lower.includes('escolhido pelo outro lado')
    ) {
      return {
        ...ab,
        description:
          `${ab.description}\n\n[Treinamento Especial — Esotérico / Iniciado]: Você soma o ritual de 1º círculo aprendido em Iniciado aos três rituais de Escolhido pelo Outro Lado (4 rituais iniciais).`,
      };
    }
    if (
      prevTrail === 'Durão' &&
      targetClass === 'Combatente' &&
      lower.includes('ataque especial')
    ) {
      return {
        ...ab,
        description:
          `${ab.description}\n\n[Treinamento Especial — Durão / Pancada Forte]: Você perdeu Pancada Forte, mas reduz o custo de ativação de Ataque Especial em -1 PE.`,
      };
    }
    if (
      prevTrail === 'Esperto' &&
      targetClass === 'Especialista' &&
      lower.includes('perito')
    ) {
      return {
        ...ab,
        description:
          `${ab.description}\n\n[Treinamento Especial — Esperto / Entendido]: Você perdeu Entendido, mas reduz o custo de ativação de Perito em -1 PE.`,
      };
    }
    return ab;
  });

  return {
    ...synced,
    abilities: updatedAbilities,
  };
}

// ============================================================================
// 5. CAPACIDADE DE RITUAIS & GRIMÓRIO RITUALÍSTICO (GRADUADO)
// ============================================================================
export interface RitualCapacityInfo {
  maxCircle: number;
  knownLimit: number;
  knownCount: number;
  knownByCircle: [number, number, number, number];
  /** Limite máximo de rituais que o personagem pode ter de cada círculo (1º..4º),
   * já que rituais antigos não podem ser trocados por círculos maiores. */
  maxByCircle: [number, number, number, number];
  /** Indica se o círculo (ou a soma dos círculos >= ele) excedeu o permitido. */
  circleExceeded: [boolean, boolean, boolean, boolean];
  breakdown: string[];
  hasGrimoire: boolean;
  grimoireLimit: number;
  grimoireCount: number;
  grimoireByCircle: [number, number, number, number];
}

export function computeRitualCapacity(sheet: AgentSheet): RitualCapacityInfo {
  const isOcultista = sheet.className === 'Ocultista';
  const isSurvivor = sheet.className === 'Sobrevivente';
  const steps = getProgressionSteps(sheet);
  const { separateLevelAndNex } = getRuleFlags(sheet);
  const progressValue = separateLevelAndNex ? sheet.level || 1 : sheet.nex || 5;

  const hasAbility = (keyword: string) =>
    sheet.abilities.some((a) => a.name.toLowerCase().includes(keyword));

  // Quantas vezes o poder paranormal "Aprender Ritual" foi adicionado
  const aprenderRitualCount = sheet.abilities.filter((a) =>
    a.name.toLowerCase().includes('aprender ritual')
  ).length;

  // Círculo máximo acessível
  let maxCircle = 0;
  if (isOcultista) {
    if (separateLevelAndNex) {
      maxCircle =
        progressValue >= 17 ? 4 : progressValue >= 11 ? 3 : progressValue >= 5 ? 2 : 1;
    } else {
      maxCircle =
        progressValue >= 85 ? 4 : progressValue >= 55 ? 3 : progressValue >= 25 ? 2 : 1;
    }
  } else if (!isSurvivor && aprenderRitualCount > 0) {
    if (separateLevelAndNex) {
      maxCircle = progressValue >= 15 ? 3 : progressValue >= 9 ? 2 : 1;
    } else {
      maxCircle = progressValue >= 75 ? 3 : progressValue >= 45 ? 2 : 1;
    }
  } else if (
    isSurvivor &&
    (hasAbility('iniciado') || (sheet.trailName === 'Esotérico' && (sheet.stage ?? 1) >= 4))
  ) {
    maxCircle = 1;
  }

  let knownLimit = 0;
  // Slots ganhos após liberar cada círculo (cumulativos de cima para baixo: c4 <= maxC4, c3+c4 <= maxC3, c2+c3+c4 <= maxC2)
  let maxC2 = 0;
  let maxC3 = 0;
  let maxC4 = 0;
  const breakdown: string[] = [];

  // 1. Base de Ocultista (Escolhido pelo Outro Lado: 3 iniciais + 1 por avanço de NEX/Nível)
  // Marcos de círculo (0-based steps): 2º círculo a partir do step 4 (NEX 25%/Nív 5),
  // 3º a partir do step 10 (NEX 55%/Nív 11), 4º a partir do step 16 (NEX 85%/Nív 17).
  if (isOcultista) {
    const baseOcultista = 3 + steps;
    knownLimit += baseOcultista;
    if (steps >= 4) maxC2 += steps - 3;
    if (steps >= 10) maxC3 += steps - 9;
    if (steps >= 16) maxC4 += steps - 15;
    breakdown.push(`Escolhido pelo Outro Lado: ${baseOcultista}`);
  }

  // 2. Sobrevivente Esotérico (Estágio 4 - Iniciado) ou ex-Esotérico via Treinamento Especial (1º círculo)
  if (
    hasAbility('iniciado') ||
    sheet.survivorOrigin?.trailName === 'Esotérico' ||
    (isSurvivor && sheet.trailName === 'Esotérico' && (sheet.stage ?? 1) >= 4)
  ) {
    knownLimit += 1;
    breakdown.push('Esotérico (Iniciado): +1');
  }

  // 3. Graduado (NEX 10% / Nível 2 - Saber Ampliado): +1 ritual por círculo desbloqueado (1..4)
  const isGraduado =
    isOcultista &&
    (sheet.trailName === 'Graduado' || hasAbility('saber ampliado'));
  const hasSaberAmpliado =
    hasAbility('saber ampliado') ||
    (isGraduado && (separateLevelAndNex ? progressValue >= 2 : progressValue >= 10));
  if (hasSaberAmpliado && maxCircle >= 1) {
    knownLimit += maxCircle;
    if (maxCircle >= 2) maxC2 += maxCircle - 1;
    if (maxCircle >= 3) maxC3 += maxCircle - 2;
    if (maxCircle >= 4) maxC4 += maxCircle - 3;
    breakdown.push(`Saber Ampliado: +${maxCircle}`);
  }

  // 4. Lâmina Paranormal (NEX 10% / Nível 2 - Lâmina Maldita): +1 ritual de 1º círculo (Amaldiçoar Arma)
  if (hasAbility('lâmina maldita') || hasAbility('lamina maldita')) {
    knownLimit += 1;
    breakdown.push('Lâmina Maldita: +1');
  }

  // 5. Poder Paranormal "Aprender Ritual" (+1 por vez escolhido, até o círculo máximo acessível)
  if (aprenderRitualCount > 0) {
    knownLimit += aprenderRitualCount;
    if (maxCircle >= 2) maxC2 += aprenderRitualCount;
    if (maxCircle >= 3) maxC3 += aprenderRitualCount;
    if (maxCircle >= 4) maxC4 += aprenderRitualCount;
    breakdown.push(`Aprender Ritual: +${aprenderRitualCount}`);
  }

  const maxByCircle: [number, number, number, number] = [
    knownLimit,
    Math.min(knownLimit, maxC2),
    Math.min(knownLimit, maxC3),
    Math.min(knownLimit, maxC4),
  ];

  // 6. Grimório Ritualístico (Graduado NEX 40% / Nível 8): INT + 1 por círculo acima do 2º
  const hasGrimoire =
    hasAbility('grimório ritualístico') ||
    hasAbility('grimorio ritualistico') ||
    (isGraduado && (separateLevelAndNex ? progressValue >= 8 : progressValue >= 40));
  const grimoireLimit = hasGrimoire
    ? Math.max(0, sheet.attributes.int) +
      (maxCircle >= 3 ? 1 : 0) +
      (maxCircle >= 4 ? 1 : 0)
    : 0;

  // Contagens reais na ficha
  const knownByCircle: [number, number, number, number] = [0, 0, 0, 0];
  const grimoireByCircle: [number, number, number, number] = [0, 0, 0, 0];
  let knownCount = 0;
  let grimoireCount = 0;

  for (const r of sheet.rituals) {
    const idx = Math.max(0, Math.min(3, (r.circle || 1) - 1));
    if (hasGrimoire && r.inGrimoire) {
      grimoireCount += 1;
      grimoireByCircle[idx] += 1;
    } else {
      knownCount += 1;
      knownByCircle[idx] += 1;
    }
  }

  const sumFrom4 = knownByCircle[3];
  const sumFrom3 = knownByCircle[2] + sumFrom4;
  const sumFrom2 = knownByCircle[1] + sumFrom3;
  const circleExceeded: [boolean, boolean, boolean, boolean] = [
    knownCount > maxByCircle[0],
    knownByCircle[1] > maxByCircle[1] || sumFrom2 > maxByCircle[1],
    knownByCircle[2] > maxByCircle[2] || sumFrom3 > maxByCircle[2],
    knownByCircle[3] > maxByCircle[3] || sumFrom4 > maxByCircle[3],
  ];

  return {
    maxCircle,
    knownLimit,
    knownCount,
    knownByCircle,
    maxByCircle,
    circleExceeded,
    breakdown,
    hasGrimoire,
    grimoireLimit,
    grimoireCount,
    grimoireByCircle,
  };
}
