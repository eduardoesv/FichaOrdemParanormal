import { CLASSES, HABILIDADES, ORIGENS } from '../data/catalog';
import type { AgentAbility, AgentSheet } from '../types';

export interface RuleFlags {
  useDetermination: boolean;
  separateLevelAndNex: boolean;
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
// 1. ADAPTAÇÃO DE TEXTO DE HABILIDADES CONFORME REGRAS OPCIONAIS (PD / NÍVEL)
// ============================================================================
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
      .replace(/\bNEX 10%\b/gi, 'Nível 2')
      .replace(/\bNEX 40%\b/gi, 'Nível 8')
      .replace(/\bNEX 65%\b/gi, 'Nível 13')
      .replace(/\bNEX 99%\b/gi, 'Nível 20');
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
  defense: number;
  load: number;
  label: string;
}

export function getAbilityPassiveBonus(
  ability: AgentAbility,
  sheet: AgentSheet
): PassiveBonusSummary | null {
  const n = ability.name.toLowerCase();
  const tiers = getProgressionTiers(sheet);
  const { useDetermination } = getRuleFlags(sheet);

  if (n.includes('cicatrizes psicológicas') || n.includes('cicatrizes psicologicas')) {
    // Na regra opcional de PD (SaHp105), Cicatrizes Psicológicas deixa de dar bônus numérico
    // de Sanidade/PD e passa a dar +1d20 em Vontade contra medo (sem automação de barra).
    if (useDetermination) return null;
    return { hpMax: 0, peMax: 0, sanMax: tiers, pdMax: 0, defense: 0, load: 0, label: `+${tiers} SAN` };
  }

  if (n.includes('calejado')) {
    return { hpMax: tiers, peMax: 0, sanMax: 0, pdMax: 0, defense: 0, load: 0, label: `+${tiers} PV` };
  }

  if (n.includes('sangue de ferro')) {
    const bonus = tiers * 2;
    return { hpMax: bonus, peMax: 0, sanMax: 0, pdMax: 0, defense: 0, load: 0, label: `+${bonus} PV` };
  }

  if (n.includes('potencial aprimorado')) {
    const perTier = n.includes('afinidade') ? 2 : 1;
    const bonus = tiers * perTier;
    return useDetermination
      ? { hpMax: 0, peMax: 0, sanMax: 0, pdMax: bonus, defense: 0, load: 0, label: `+${bonus} PD` }
      : { hpMax: 0, peMax: bonus, sanMax: 0, pdMax: 0, defense: 0, load: 0, label: `+${bonus} PE` };
  }

  if (n.includes('casca grossa')) {
    return { hpMax: tiers, peMax: 0, sanMax: 0, pdMax: 0, defense: 0, load: 0, label: `+${tiers} PV` };
  }

  if (n.includes('reflexos defensivos')) {
    return { hpMax: 0, peMax: 0, sanMax: 0, pdMax: 0, defense: 2, load: 0, label: '+2 Defesa' };
  }

  if (n.includes('inventário otimizado') || n.includes('inventario otimizado')) {
    return { hpMax: 0, peMax: 0, sanMax: 0, pdMax: 0, defense: 0, load: 5, label: '+5 Carga' };
  }

  if (n.includes('durão (estágio 2)') || n.includes('durao (estagio 2)')) {
    return { hpMax: 2, peMax: 0, sanMax: 0, pdMax: 0, defense: 0, load: 0, label: '+2 PV' };
  }

  if (n.includes('esperto (estágio 2)') || n.includes('esperto (estagio 2)')) {
    return useDetermination
      ? { hpMax: 0, peMax: 0, sanMax: 0, pdMax: 1, defense: 0, load: 0, label: '+1 PD' }
      : { hpMax: 0, peMax: 1, sanMax: 0, pdMax: 0, defense: 0, load: 0, label: '+1 PE' };
  }

  return null;
}

export function sumActivePassiveBonuses(sheet: AgentSheet): PassiveBonusSummary {
  const total: PassiveBonusSummary = {
    hpMax: 0,
    peMax: 0,
    sanMax: 0,
    pdMax: 0,
    defense: 0,
    load: 0,
    label: '',
  };
  for (const ab of sheet.abilities) {
    if (!ab.active) continue;
    const b = getAbilityPassiveBonus(ab, sheet);
    if (!b) continue;
    total.hpMax += b.hpMax;
    total.peMax += b.peMax;
    total.sanMax += b.sanMax;
    total.pdMax += b.pdMax;
    total.defense += b.defense;
    total.load += b.load;
  }
  return total;
}

// ============================================================================
// 3. RECÁLCULO AUTOMÁTICO DE PV / PE / SAN / PD E HABILIDADES DE PROGRESSÃO
// ============================================================================
export function recalculateVitalsWithPassives(sheet: AgentSheet): AgentSheet {
  const cls = CLASSES.find((c) => c.name === sheet.className) ?? CLASSES[0];
  const isSurvivor = sheet.className === 'Sobrevivente';
  const steps = getProgressionSteps(sheet);
  const { separateLevelAndNex } = getRuleFlags(sheet);
  const passives = sumActivePassiveBonuses(sheet);

  const baseHp = isSurvivor
    ? cls.pvInitial + sheet.attributes.vig + steps * cls.pvPerLevel
    : cls.pvInitial +
      sheet.attributes.vig +
      steps * (cls.pvPerLevel + sheet.attributes.vig);
  const basePe = isSurvivor
    ? cls.peInitial + sheet.attributes.pre + steps * cls.pePerLevel
    : cls.peInitial +
      sheet.attributes.pre +
      steps * (cls.pePerLevel + sheet.attributes.pre);
  const baseSan = cls.sanInitial + steps * cls.sanPerLevel;
  const basePd = isSurvivor
    ? cls.pdInitial + sheet.attributes.pre + steps * cls.pdPerLevel
    : cls.pdInitial +
      sheet.attributes.pre +
      steps * (cls.pdPerLevel + sheet.attributes.pre);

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

  const nextPePerTurn = isSurvivor
    ? 1
    : Math.max(
        1,
        separateLevelAndNex ? sheet.level || 1 : Math.floor((sheet.nex || 5) / 5)
      );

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

    // Habilidade base de outra classe (ou Cicatrizado abaixo do Estágio 3)
    const baseOwner = isClassBaseAbility(ab);
    if (baseOwner) {
      if (baseOwner !== sheet.className) return false;
      if (
        isSurvivor &&
        lowerName.includes('cicatrizado') &&
        stage < 3
      ) {
        return false;
      }
      return true;
    }

    // Trilha
    if (ab.category.startsWith('Trilha (')) {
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
    if (stage >= 3) {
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
// 4. TREINAMENTO ESPECIAL (SOBREVIVENTE ESTÁGIO 5 -> CLASSE DE AGENTE)
// ============================================================================
export function applySpecialTraining(
  sheet: AgentSheet,
  targetClass: 'Combatente' | 'Especialista' | 'Ocultista'
): AgentSheet {
  const cls = CLASSES.find((c) => c.name === targetClass) ?? CLASSES[0];
  const prevTrail = sheet.trailName;

  // Remove habilidades exclusivas de Sobrevivente (Empenho, Cicatrizado, Trilha de Sobrevivente)
  const keptAbilities = sheet.abilities.filter((ab) => {
    const cat = ab.category.toLowerCase();
    const n = ab.name.toLowerCase();
    if (cat === 'sobrevivente' || cat === 'trilha (sobrevivente)') return false;
    if (n.includes('empenho') || n.includes('cicatrizado')) return false;
    return true;
  });

  const transitioned: AgentSheet = {
    ...sheet,
    className: targetClass,
    trailName: '',
    stage: undefined,
    level: 1,
    nex: 5,
    proficienciesText: cls.proficiencies,
    abilities: keptAbilities,
  };

  // Adiciona habilidades base da nova classe e recalcula PV/PE/SAN/PD
  const synced = applyAutomaticProgression(transitioned);

  // Ajusta habilidades de classe alteradas pela trilha anterior de Sobrevivente (SaH)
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
          `${ab.description}\n\n[Treinamento Especial — Esotérico]: Por ter trilhado o caminho Esotérico como Sobrevivente, você recebe +1 ritual adicional de 1º círculo (4 rituais iniciais em vez de 3).`,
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
          `${ab.description}\n\n[Treinamento Especial — Durão]: Sua resistência forjada como Sobrevivente acompanha seu treinamento na Ordem.`,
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
          `${ab.description}\n\n[Treinamento Especial — Esperto]: Por ter sido um Sobrevivente Esperto, você mantém sua versatilidade e recebe +1 perícia treinada adicional.`,
      };
    }
    return ab;
  });

  return {
    ...synced,
    abilities: updatedAbilities,
  };
}
