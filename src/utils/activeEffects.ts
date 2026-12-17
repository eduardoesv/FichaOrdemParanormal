import type { ActiveSheetEffect, AgentAbility, AgentRitual } from '../types';

export interface ActivatableTier {
  id: string;
  label: string;
  peCost: number;
  summary: string;
}

export interface ActivatableSpec {
  sourceId: string;
  sourceName: string;
  sourceKind: 'ability' | 'ritual';
  element?: string;
  requiresWeaponTarget?: boolean;
  requiresElementChoice?: boolean;
  tiers: ActivatableTier[];
  buildEffect: (opts: {
    tier: ActivatableTier;
    targetWeaponId?: string;
    chosenElement?: string;
  }) => ActiveSheetEffect;
}

const RITUAL_BASE_PE: Record<number, number> = {
  1: 1,
  2: 3,
  3: 6,
  4: 10,
};

function parseExtraPeCost(text?: string): number | null {
  if (!text) return null;
  const m = text.match(/\+(\d+)\s*P[ED]/i);
  return m ? parseInt(m[1], 10) : null;
}

/**
 * Identifica se uma Habilidade ou Poder possui ativação de duração de cena/sustentada.
 * Poderes instantâneos de ação (ex: Ataque Especial, Perito, Eclético) retornam null.
 */
export function getActivatableAbilitySpec(
  ab: AgentAbility
): ActivatableSpec | null {
  const n = ab.name.toLowerCase();

  // 1. Arma de Sangue (OPp125) — gera a arma "Arma de Sangue" na aba Combate!
  if (n.includes('arma de sangue')) {
    return {
      sourceId: ab.id,
      sourceName: ab.name,
      sourceKind: 'ability',
      element: 'Sangue',
      tiers: [
        {
          id: 'padrao',
          label: 'Padrão',
          peCost: 2,
          summary: 'Gera Arma de Sangue (1d6 Sangue, 20/x2, CaC Leve)',
        },
        {
          id: 'afinidade',
          label: 'Afinidade',
          peCost: 2,
          summary: 'Gera Arma de Sangue Aprimorada (1d10 Sangue, 20/x2, CaC Leve)',
        },
      ],
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: ab.id,
        sourceName: ab.name,
        sourceKind: 'ability',
        tierLabel: tier.label,
        element: 'Sangue',
        peCost: tier.peCost,
        grantedWeapon: {
          name: 'Arma de Sangue',
          damage: tier.id === 'afinidade' ? '1d10' : '1d6',
          critThreshold: 20,
          critMultiplier: 2,
          damageType: 'Sangue',
          grip: 'Corpo a Corpo – Leves',
        },
        notes: tier.summary,
      }),
    };
  }

  // 2. Sangue Fervente (Poder Paranormal de Sangue)
  if (n.includes('sangue fervente')) {
    return {
      sourceId: ab.id,
      sourceName: ab.name,
      sourceKind: 'ability',
      element: 'Sangue',
      tiers: [
        {
          id: 'padrao',
          label: 'Padrão (Machucado)',
          peCost: 0,
          summary: '+1 FOR ou AGI enquanto machucado (efeito ativo em cena)',
        },
        {
          id: 'afinidade',
          label: 'Afinidade (Machucado)',
          peCost: 0,
          summary: '+2 FOR ou AGI enquanto machucado (efeito ativo em cena)',
        },
      ],
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: ab.id,
        sourceName: ab.name,
        sourceKind: 'ability',
        tierLabel: tier.label,
        element: 'Sangue',
        peCost: tier.peCost,
        notes: tier.summary,
      }),
    };
  }

  // 3. Visão do Oculto / Campo Protetor / Resistir a Elemento / Surto Temporal / Poderes com "pela cena"
  const descLower = (ab.description || '').toLowerCase();
  const isSceneDuration =
    descLower.includes('até o fim da cena') ||
    descLower.includes('pelo resto da cena') ||
    descLower.includes('durante a cena') ||
    descLower.includes('dura a cena');
  const peMatch = descLower.match(/gastar\s+(\d+)\s*p[ed]/i);

  if (isSceneDuration && peMatch) {
    const cost = parseInt(peMatch[1], 10);
    const defMatch = descLower.match(/\+(\d+)\s*(?:na|em)\s*defesa/i);
    const atkMatch = descLower.match(/\+(\d+)\s*(?:nos|em)\s*testes\s*de\s*ataque/i);
    const dmgMatch = descLower.match(/\+(\d+)\s*(?:nas|em)\s*rolagens\s*de\s*dano/i);
    const skillMatch = descLower.match(/\+(\d+)\s*em\s*testes\s*de\s*per/i);

    return {
      sourceId: ab.id,
      sourceName: ab.name,
      sourceKind: 'ability',
      tiers: [
        {
          id: 'padrao',
          label: 'Ativar em Cena',
          peCost: cost,
          summary: [
            defMatch ? `+${defMatch[1]} Defesa` : '',
            atkMatch ? `+${atkMatch[1]} Ataque` : '',
            dmgMatch ? `+${dmgMatch[1]} Dano` : '',
            skillMatch ? `+${skillMatch[1]} Perícias` : '',
          ]
            .filter(Boolean)
            .join(' · ') || 'Efeito ativo até o fim da cena',
        },
      ],
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: ab.id,
        sourceName: ab.name,
        sourceKind: 'ability',
        tierLabel: tier.label,
        peCost: tier.peCost,
        defenseBonus: defMatch ? parseInt(defMatch[1], 10) : undefined,
        attackBonus: atkMatch ? parseInt(atkMatch[1], 10) : undefined,
        meleeDamageBonus: dmgMatch ? parseInt(dmgMatch[1], 10) : undefined,
        allSkillsBonus: skillMatch ? parseInt(skillMatch[1], 10) : undefined,
        notes: tier.summary,
      }),
    };
  }

  return null;
}

/**
 * Identifica se um Ritual possui ativação de duração de cena ou sustentada,
 * com suporte a Normal / Discente / Verdadeiro e seleção de arma alvo quando aplicável.
 */
export function getActivatableRitualSpec(
  rit: AgentRitual
): ActivatableSpec | null {
  const n = rit.name.toLowerCase();
  const basePe = RITUAL_BASE_PE[rit.circle] ?? 1;
  const discExtra = rit.discenteCost ?? parseExtraPeCost(rit.discente);
  const verdExtra = rit.verdadeiroCost ?? parseExtraPeCost(rit.verdadeiro);

  // 1. Amaldiçoar Arma (OPp134) — escolhe arma ativa em Combate + elemento!
  if (n.includes('amaldiçoar arma') || n.includes('amaldicoar arma')) {
    const needsEl =
      !rit.element || rit.element.toLowerCase() === 'varia';
    const tiers: ActivatableTier[] = [
      {
        id: 'normal',
        label: 'Normal',
        peCost: basePe,
        summary: '+1d6 de dano do elemento na arma escolhida',
      },
      {
        id: 'discente',
        label: 'Discente',
        peCost: basePe + (discExtra ?? 2),
        summary: '+2d6 de dano do elemento na arma escolhida',
      },
      {
        id: 'verdadeiro',
        label: 'Verdadeiro',
        peCost: basePe + (verdExtra ?? 5),
        summary: '+4d6 de dano do elemento na arma escolhida',
      },
    ];
    return {
      sourceId: rit.id,
      sourceName: rit.name,
      sourceKind: 'ritual',
      element: rit.element,
      requiresWeaponTarget: true,
      requiresElementChoice: needsEl,
      tiers,
      buildEffect: ({ tier, targetWeaponId, chosenElement }) => {
        const el = chosenElement || (needsEl ? 'Conhecimento' : rit.element);
        const formula =
          tier.id === 'verdadeiro'
            ? '4d6'
            : tier.id === 'discente'
              ? '2d6'
              : '1d6';
        return {
          id: crypto.randomUUID(),
          sourceId: rit.id,
          sourceName: rit.name,
          sourceKind: 'ritual',
          tierLabel: tier.label,
          element: el,
          peCost: tier.peCost,
          targetWeaponId,
          weaponExtraDamage: {
            formula,
            type: el,
            multiplyOnCrit: false,
          },
          notes: `+${formula} ${el}`,
        };
      },
    };
  }

  // 2. Arma Atroz (OPp135) — escolhe arma corpo a corpo ativa em Combate!
  if (n.includes('arma atroz')) {
    return {
      sourceId: rit.id,
      sourceName: rit.name,
      sourceKind: 'ritual',
      element: 'Sangue',
      requiresWeaponTarget: true,
      tiers: [
        {
          id: 'normal',
          label: 'Normal',
          peCost: basePe,
          summary: '+2 em testes de ataque e +1 na margem de ameaça',
        },
        {
          id: 'discente',
          label: 'Discente',
          peCost: basePe + (discExtra ?? 2),
          summary: '+5 em testes de ataque e +1 na margem de ameaça',
        },
        {
          id: 'verdadeiro',
          label: 'Verdadeiro',
          peCost: basePe + (verdExtra ?? 5),
          summary: '+5 em testes de ataque, +2 na margem e +2 no multiplicador',
        },
      ],
      buildEffect: ({ tier, targetWeaponId }) => ({
        id: crypto.randomUUID(),
        sourceId: rit.id,
        sourceName: rit.name,
        sourceKind: 'ritual',
        tierLabel: tier.label,
        element: 'Sangue',
        peCost: tier.peCost,
        targetWeaponId,
        weaponAttackBonus: tier.id === 'normal' ? 2 : 5,
        weaponThreatBonus: tier.id === 'verdadeiro' ? 2 : 1,
        weaponMultBonus: tier.id === 'verdadeiro' ? 2 : 0,
        notes: tier.summary,
      }),
    };
  }

  // 3. Armadura de Sangue (OPp135)
  if (n.includes('armadura de sangue')) {
    return {
      sourceId: rit.id,
      sourceName: rit.name,
      sourceKind: 'ritual',
      element: 'Sangue',
      tiers: [
        {
          id: 'normal',
          label: 'Normal',
          peCost: basePe,
          summary: '+5 na Defesa',
        },
        {
          id: 'discente',
          label: 'Discente',
          peCost: basePe + (discExtra ?? 2),
          summary: '+10 na Defesa e RD 5 (balístico, corte, impacto, perfuração)',
        },
        {
          id: 'verdadeiro',
          label: 'Verdadeiro',
          peCost: basePe + (verdExtra ?? 5),
          summary: '+15 na Defesa e RD 10 (balístico, corte, impacto, perfuração)',
        },
      ],
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: rit.id,
        sourceName: rit.name,
        sourceKind: 'ritual',
        tierLabel: tier.label,
        element: 'Sangue',
        peCost: tier.peCost,
        defenseBonus:
          tier.id === 'verdadeiro' ? 15 : tier.id === 'discente' ? 10 : 5,
        notes: tier.summary,
      }),
    };
  }

  // 4. Embaralhar (OPp141)
  if (n.includes('embaralhar')) {
    return {
      sourceId: rit.id,
      sourceName: rit.name,
      sourceKind: 'ritual',
      element: 'Energia',
      tiers: [
        {
          id: 'normal',
          label: 'Normal (3 cópias)',
          peCost: basePe,
          summary: '+6 na Defesa',
        },
        {
          id: 'discente',
          label: 'Discente (5 cópias)',
          peCost: basePe + (discExtra ?? 2),
          summary: '+10 na Defesa',
        },
        {
          id: 'verdadeiro',
          label: 'Verdadeiro (8 cópias)',
          peCost: basePe + (verdExtra ?? 5),
          summary: '+16 na Defesa',
        },
      ],
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: rit.id,
        sourceName: rit.name,
        sourceKind: 'ritual',
        tierLabel: tier.label,
        element: 'Energia',
        peCost: tier.peCost,
        defenseBonus:
          tier.id === 'verdadeiro' ? 16 : tier.id === 'discente' ? 10 : 6,
        notes: tier.summary,
      }),
    };
  }

  // 5. Ódio Incontrolável (OPp146)
  if (n.includes('ódio incontrolável') || n.includes('odio incontrolavel')) {
    return {
      sourceId: rit.id,
      sourceName: rit.name,
      sourceKind: 'ritual',
      element: 'Sangue',
      tiers: [
        {
          id: 'normal',
          label: 'Normal',
          peCost: basePe,
          summary: '+2 ataque e dano CaC, RD 5',
        },
        {
          id: 'discente',
          label: 'Discente',
          peCost: basePe + (discExtra ?? 2),
          summary: '+2 ataque e dano CaC, RD 5 e 1 ataque extra por ação agredir',
        },
        {
          id: 'verdadeiro',
          label: 'Verdadeiro',
          peCost: basePe + (verdExtra ?? 5),
          summary: '+5 ataque e dano CaC, RD 5 e 1 ataque extra por ação agredir',
        },
      ],
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: rit.id,
        sourceName: rit.name,
        sourceKind: 'ritual',
        tierLabel: tier.label,
        element: 'Sangue',
        peCost: tier.peCost,
        attackBonus: tier.id === 'verdadeiro' ? 5 : 2,
        meleeDamageBonus: tier.id === 'verdadeiro' ? 5 : 2,
        notes: tier.summary,
      }),
    };
  }

  // 6. Coincidência Forçada (OPp136)
  if (n.includes('coincidência forçada') || n.includes('coincidencia forcada')) {
    return {
      sourceId: rit.id,
      sourceName: rit.name,
      sourceKind: 'ritual',
      element: 'Energia',
      tiers: [
        {
          id: 'normal',
          label: 'Normal',
          peCost: basePe,
          summary: '+2 em testes de perícia',
        },
        {
          id: 'discente',
          label: 'Discente',
          peCost: basePe + (discExtra ?? 2),
          summary: '+2 em testes de perícia (aliados à escolha)',
        },
        {
          id: 'verdadeiro',
          label: 'Verdadeiro',
          peCost: basePe + (verdExtra ?? 5),
          summary: '+5 em testes de perícia (aliados à escolha)',
        },
      ],
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: rit.id,
        sourceName: rit.name,
        sourceKind: 'ritual',
        tierLabel: tier.label,
        element: 'Energia',
        peCost: tier.peCost,
        allSkillsBonus: tier.id === 'verdadeiro' ? 5 : 2,
        notes: tier.summary,
      }),
    };
  }

  // 7. Fortalecimento Sensorial (OPp143)
  if (n.includes('fortalecimento sensorial')) {
    return {
      sourceId: rit.id,
      sourceName: rit.name,
      sourceKind: 'ritual',
      element: 'Sangue',
      tiers: [
        {
          id: 'normal',
          label: 'Normal',
          peCost: basePe,
          summary: '+1d20 em Investigação, Luta, Percepção e Pontaria',
        },
        {
          id: 'discente',
          label: 'Discente',
          peCost: basePe + (discExtra ?? 2),
          summary: '+1d20 em Inv/Lut/Per/Pon e inimigos sofrem -1d20 contra você',
        },
        {
          id: 'verdadeiro',
          label: 'Verdadeiro',
          peCost: basePe + (verdExtra ?? 5),
          summary: '+1d20 em Inv/Lut/Per/Pon, não fica desprevenido nem flanqueado',
        },
      ],
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: rit.id,
        sourceName: rit.name,
        sourceKind: 'ritual',
        tierLabel: tier.label,
        element: 'Sangue',
        peCost: tier.peCost,
        sensoryDiceBonus: 1,
        notes: tier.summary,
      }),
    };
  }

  // 8. Forma Monstruosa (OPp143)
  if (n.includes('forma monstruosa')) {
    return {
      sourceId: rit.id,
      sourceName: rit.name,
      sourceKind: 'ritual',
      element: 'Sangue',
      tiers: [
        {
          id: 'normal',
          label: 'Normal',
          peCost: basePe,
          summary: '+5 ataque e dano CaC, +30 PV temporários',
        },
        {
          id: 'verdadeiro',
          label: 'Verdadeiro',
          peCost: basePe + (verdExtra ?? 5),
          summary: '+10 ataque e dano CaC, +50 PV temporários',
        },
      ],
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: rit.id,
        sourceName: rit.name,
        sourceKind: 'ritual',
        tierLabel: tier.label,
        element: 'Sangue',
        peCost: tier.peCost,
        attackBonus: tier.id === 'verdadeiro' ? 10 : 5,
        meleeDamageBonus: tier.id === 'verdadeiro' ? 10 : 5,
        notes: tier.summary,
      }),
    };
  }

  // 9. Qualquer outro ritual de duração "cena" ou "sustentada" ganha botão Ativar com Normal/Discente/Verdadeiro!
  const dur = (rit.duration || '').toLowerCase();
  if (dur.includes('cena') || dur.includes('sustentad')) {
    const tiers: ActivatableTier[] = [
      {
        id: 'normal',
        label: 'Normal',
        peCost: basePe,
        summary: `Duração: ${rit.duration}`,
      },
    ];
    if (rit.discente) {
      tiers.push({
        id: 'discente',
        label: 'Discente',
        peCost: basePe + (discExtra ?? 2),
        summary: 'Versão Discente ativa em cena',
      });
    }
    if (rit.verdadeiro) {
      tiers.push({
        id: 'verdadeiro',
        label: 'Verdadeiro',
        peCost: basePe + (verdExtra ?? 5),
        summary: 'Versão Verdadeira ativa em cena',
      });
    }
    return {
      sourceId: rit.id,
      sourceName: rit.name,
      sourceKind: 'ritual',
      element: rit.element,
      tiers,
      buildEffect: ({ tier }) => ({
        id: crypto.randomUUID(),
        sourceId: rit.id,
        sourceName: rit.name,
        sourceKind: 'ritual',
        tierLabel: tier.label,
        element: rit.element,
        peCost: tier.peCost,
        notes: tier.summary,
      }),
    };
  }

  return null;
}

export interface ActiveEffectsSummary {
  defenseBonus: number;
  allSkillsBonus: number;
  attackBonus: number;
  meleeDamageBonus: number;
  sensoryDiceBonus: number;
  grantedWeapons: ActiveSheetEffect[];
  weaponBuffsByTarget: Record<
    string,
    {
      attackBonus: number;
      threatBonus: number;
      multBonus: number;
      extraDamages: Array<{
        formula: string;
        type: string;
        multiplyOnCrit: boolean;
        source: string;
      }>;
      labels: string[];
    }
  >;
}

export function sumActiveEffects(
  effects: ActiveSheetEffect[] = []
): ActiveEffectsSummary {
  const summary: ActiveEffectsSummary = {
    defenseBonus: 0,
    allSkillsBonus: 0,
    attackBonus: 0,
    meleeDamageBonus: 0,
    sensoryDiceBonus: 0,
    grantedWeapons: [],
    weaponBuffsByTarget: {},
  };

  for (const eff of effects) {
    if (eff.defenseBonus) summary.defenseBonus += eff.defenseBonus;
    if (eff.allSkillsBonus) summary.allSkillsBonus += eff.allSkillsBonus;
    if (eff.attackBonus) summary.attackBonus += eff.attackBonus;
    if (eff.meleeDamageBonus) summary.meleeDamageBonus += eff.meleeDamageBonus;
    if (eff.sensoryDiceBonus) {
      summary.sensoryDiceBonus = Math.max(
        summary.sensoryDiceBonus,
        eff.sensoryDiceBonus
      );
    }
    if (eff.grantedWeapon) {
      summary.grantedWeapons.push(eff);
    }
    if (eff.targetWeaponId) {
      if (!summary.weaponBuffsByTarget[eff.targetWeaponId]) {
        summary.weaponBuffsByTarget[eff.targetWeaponId] = {
          attackBonus: 0,
          threatBonus: 0,
          multBonus: 0,
          extraDamages: [],
          labels: [],
        };
      }
      const bucket = summary.weaponBuffsByTarget[eff.targetWeaponId];
      if (eff.weaponAttackBonus) bucket.attackBonus += eff.weaponAttackBonus;
      if (eff.weaponThreatBonus) bucket.threatBonus += eff.weaponThreatBonus;
      if (eff.weaponMultBonus) bucket.multBonus += eff.weaponMultBonus;
      if (eff.weaponExtraDamage) {
        bucket.extraDamages.push({
          formula: eff.weaponExtraDamage.formula,
          type: eff.weaponExtraDamage.type,
          multiplyOnCrit: Boolean(eff.weaponExtraDamage.multiplyOnCrit),
          source: eff.sourceName,
        });
      }
      bucket.labels.push(
        `${eff.sourceName}${eff.tierLabel ? ` (${eff.tierLabel})` : ''}`
      );
    }
  }

  return summary;
}
