import type { AttributeKey } from '../types';

export interface ConditionDefinition {
  id: string;
  name: string;
  category: 'Medo' | 'Mental' | 'Fadiga' | 'Paralisia' | 'Sentidos' | 'Física';
  shortEffect: string;
  description: string;
  source: string;
}

export const CONDITIONS: ConditionDefinition[] = [
  {
    id: 'abalado',
    name: 'Abalado',
    category: 'Medo',
    shortEffect: '-1d20 em testes',
    description:
      'O personagem sofre -1d20 em testes. Se ficar abalado novamente, em vez disso fica apavorado.',
    source: 'OPp320',
  },
  {
    id: 'agarrado',
    name: 'Agarrado',
    category: 'Paralisia',
    shortEffect: 'Desprevenido (-5 Def), imóvel, -1d20 ataques',
    description:
      'Fica desprevenido (-5 Defesa) e imóvel (0m), sofre -1d20 em testes de ataque e só pode atacar com armas leves. Ataques à distância contra um alvo agarrado têm 50% de chance de errar o alvo.',
    source: 'OPp320',
  },
  {
    id: 'alquebrado',
    name: 'Alquebrado',
    category: 'Mental',
    shortEffect: '+1 PE/PD no custo de habilidades e rituais',
    description:
      'O custo em pontos de esforço (ou determinação) das habilidades e dos rituais do personagem aumenta em +1.',
    source: 'OPp320',
  },
  {
    id: 'apavorado',
    name: 'Apavorado',
    category: 'Medo',
    shortEffect: '-2d20 em testes; deve fugir da fonte',
    description:
      'O personagem sofre -2d20 em testes de perícia e deve fugir da fonte do medo da maneira mais eficiente possível.',
    source: 'OPp320',
  },
  {
    id: 'asfixiado',
    name: 'Asfixiado',
    category: 'Física',
    shortEffect: 'Sem ar (Fortitude após VIG rodadas)',
    description:
      'Não pode respirar. Prende a respiração por VIG rodadas; depois faz Fortitude (DT 5 +5/teste) ou cai inconsciente e perde 1d6 PV/rodada.',
    source: 'OPp320',
  },
  {
    id: 'atordoado',
    name: 'Atordoado',
    category: 'Mental',
    shortEffect: 'Desprevenido (-5 Def), não pode agir',
    description: 'O personagem fica desprevenido (-5 Defesa) e não pode fazer ações.',
    source: 'OPp320',
  },
  {
    id: 'caido',
    name: 'Caído',
    category: 'Física',
    shortEffect: '-2d20 ataques CaC, desloc. 1,5m, -5 Def CaC / +5 dist.',
    description:
      'Sofre -2d20 em ataques corpo a corpo e seu deslocamento é reduzido a 1,5m. Sofre -5 na Defesa contra ataques corpo a corpo, mas recebe +5 na Defesa contra ataques à distância.',
    source: 'OPp320',
  },
  {
    id: 'cego',
    name: 'Cego',
    category: 'Sentidos',
    shortEffect: 'Desprevenido (-5 Def), lento, -2d20 AGI/FOR',
    description:
      'Fica desprevenido (-5 Defesa) e lento, não pode fazer testes de Percepção para observar e sofre -2d20 em perícias baseadas em Agilidade ou Força. Alvos recebem camuflagem total.',
    source: 'OPp320',
  },
  {
    id: 'confuso',
    name: 'Confuso',
    category: 'Mental',
    shortEffect: 'Comportamento aleatório (1d6/turno)',
    description:
      'Role 1d6 no início do turno: 1) Move-se em direção aleatória; 2-3) Sem ações; 4-5) Ataca o ser mais próximo (ou a si mesmo); 6) Condição termina.',
    source: 'OPp320',
  },
  {
    id: 'debilitado',
    name: 'Debilitado',
    category: 'Física',
    shortEffect: '-2d20 em testes de AGI, FOR e VIG',
    description:
      'O personagem sofre -2d20 em testes de Agilidade, Força e Vigor. Se ficar debilitado novamente, fica inconsciente.',
    source: 'OPp320',
  },
  {
    id: 'desprevenido',
    name: 'Desprevenido',
    category: 'Física',
    shortEffect: '-5 na Defesa e -2d20 em Reflexos',
    description:
      'Despreparado para reagir. Sofre -5 na Defesa e -2d20 em testes de Reflexos.',
    source: 'OPp320',
  },
  {
    id: 'doente',
    name: 'Doente',
    category: 'Física',
    shortEffect: 'Sob efeito de uma doença',
    description: 'Sob efeito de uma doença conforme a descrição da enfermidade.',
    source: 'OPp320',
  },
  {
    id: 'em_chamas',
    name: 'Em Chamas',
    category: 'Física',
    shortEffect: '1d6 de dano de fogo por turno',
    description:
      'Sofre 1d6 pontos de dano de fogo no início de seus turnos até apagar as chamas (ação padrão ou Reflexos DT 15).',
    source: 'OPp320',
  },
  {
    id: 'enjoado',
    name: 'Enjoado',
    category: 'Física',
    shortEffect: 'Apenas 1 ação (padrão ou movimento) por turno',
    description:
      'O personagem só pode realizar uma ação padrão ou de movimento (não ambas) por rodada.',
    source: 'OPp320',
  },
  {
    id: 'enredado',
    name: 'Enredado',
    category: 'Paralisia',
    shortEffect: 'Lento, vulnerável (-2 Def), -1d20 ataques',
    description:
      'Fica lento (metade do deslocamento), vulnerável (-2 Defesa) e sofre -1d20 em testes de ataque.',
    source: 'OPp321',
  },
  {
    id: 'envenenado',
    name: 'Envenenado',
    category: 'Física',
    shortEffect: 'Efeito/dano recorrente do veneno',
    description:
      'Varia de acordo com o veneno (outra condição ou dano recorrente por rodada). Dano recorrente de venenos acumula.',
    source: 'OPp321',
  },
  {
    id: 'esmorecido',
    name: 'Esmorecido',
    category: 'Mental',
    shortEffect: '-2d20 em testes de INT e PRE',
    description: 'O personagem sofre -2d20 em testes de Intelecto e Presença.',
    source: 'OPp321',
  },
  {
    id: 'exausto',
    name: 'Exausto',
    category: 'Fadiga',
    shortEffect: 'Debilitado (-2d20 AGI/FOR/VIG), lento, vulnerável (-2 Def)',
    description:
      'O personagem fica debilitado (-2d20 em AGI, FOR e VIG), lento e vulnerável (-2 Defesa). Se ficar exausto novamente, fica inconsciente.',
    source: 'OPp321',
  },
  {
    id: 'fascinado',
    name: 'Fascinado',
    category: 'Mental',
    shortEffect: '-2d20 em Percepção, sem ações',
    description:
      'Sofre -2d20 em Percepção e não pode fazer ações, exceto observar aquilo que o fascinou. Qualquer ação hostil anula.',
    source: 'OPp321',
  },
  {
    id: 'fatigado',
    name: 'Fatigado',
    category: 'Fadiga',
    shortEffect: 'Fraco (-1d20 AGI/FOR/VIG) e vulnerável (-2 Def)',
    description:
      'O personagem fica fraco (-1d20 em AGI, FOR e VIG) e vulnerável (-2 Defesa). Se ficar fatigado novamente, fica exausto.',
    source: 'OPp321',
  },
  {
    id: 'fraco',
    name: 'Fraco',
    category: 'Física',
    shortEffect: '-1d20 em testes de AGI, FOR e VIG',
    description:
      'O personagem sofre -1d20 em testes de Agilidade, Força e Vigor. Se ficar fraco novamente, fica debilitado.',
    source: 'OPp321',
  },
  {
    id: 'frustrado',
    name: 'Frustrado',
    category: 'Mental',
    shortEffect: '-1d20 em testes de INT e PRE',
    description:
      'O personagem sofre -1d20 em testes de Intelecto e Presença. Se ficar frustrado novamente, fica esmorecido.',
    source: 'OPp321',
  },
  {
    id: 'imovel',
    name: 'Imóvel',
    category: 'Paralisia',
    shortEffect: 'Deslocamento reduzido a 0m',
    description: 'Todas as formas de deslocamento do personagem são reduzidas a 0m.',
    source: 'OPp321',
  },
  {
    id: 'inconsciente',
    name: 'Inconsciente',
    category: 'Física',
    shortEffect: 'Indefeso (-10 Def), sem ações ou reações',
    description:
      'Fica indefeso (-10 Defesa, falha em Reflexos) e não pode fazer ações, incluindo reações.',
    source: 'OPp321',
  },
  {
    id: 'indefeso',
    name: 'Indefeso',
    category: 'Física',
    shortEffect: '-10 Defesa, falha automática em Reflexos',
    description:
      'Considerado desprevenido, mas sofre -10 na Defesa, falha automaticamente em Reflexos e pode sofrer golpes de misericórdia.',
    source: 'OPp321',
  },
  {
    id: 'lento',
    name: 'Lento',
    category: 'Paralisia',
    shortEffect: 'Deslocamento pela metade; sem correr/investida',
    description:
      'Todas as formas de deslocamento são reduzidas à metade e o personagem não pode correr ou fazer investidas.',
    source: 'OPp321',
  },
  {
    id: 'machucado',
    name: 'Machucado',
    category: 'Física',
    shortEffect: 'Metade ou menos dos PV máximos',
    description: 'O personagem tem metade ou menos de seus pontos de vida totais.',
    source: 'OPp321',
  },
  {
    id: 'morrendo',
    name: 'Morrendo',
    category: 'Física',
    shortEffect: '0 PV; morre após 3 turnos morrendo na cena',
    description:
      'Com 0 PV. Se iniciar três turnos morrendo na mesma cena, morre. Estabilizável com Medicina (DT 20 +5/vez).',
    source: 'OPp321',
  },
  {
    id: 'ofuscado',
    name: 'Ofuscado',
    category: 'Sentidos',
    shortEffect: '-1d20 em ataques e Percepção',
    description: 'O personagem sofre -1d20 em testes de ataque e de Percepção.',
    source: 'OPp321',
  },
  {
    id: 'paralisado',
    name: 'Paralisado',
    category: 'Paralisia',
    shortEffect: 'Imóvel, indefeso (-10 Def), só ações mentais',
    description:
      'Fica imóvel e indefeso (-10 Defesa) e só pode realizar ações puramente mentais.',
    source: 'OPp321',
  },
  {
    id: 'pasmo',
    name: 'Pasmo',
    category: 'Mental',
    shortEffect: 'Não pode fazer ações',
    description: 'O personagem não pode fazer ações.',
    source: 'OPp321',
  },
  {
    id: 'sangrando',
    name: 'Sangrando',
    category: 'Física',
    shortEffect: 'VIG DT 20 no início do turno ou perde 1d6 PV',
    description:
      'No início do turno faz teste de Vigor (DT 20). Se passar, estanca; se falhar, perde 1d6 PV e continua sangrando.',
    source: 'OPp321',
  },
  {
    id: 'surdo',
    name: 'Surdo',
    category: 'Sentidos',
    shortEffect: '-2d20 em Iniciativa; não faz Percepção p/ ouvir',
    description:
      'Não pode fazer testes de Percepção para ouvir e sofre -2d20 em testes de Iniciativa. Considerado em condição ruim para conjurar rituais.',
    source: 'OPp321',
  },
  {
    id: 'surpreendido',
    name: 'Surpreendido',
    category: 'Física',
    shortEffect: 'Desprevenido (-5 Def) e sem ações',
    description: 'Fica desprevenido (-5 Defesa) e não pode fazer ações.',
    source: 'OPp321',
  },
  {
    id: 'vulneravel',
    name: 'Vulnerável',
    category: 'Física',
    shortEffect: '-2 na Defesa',
    description: 'O personagem sofre -2 na Defesa.',
    source: 'OPp321',
  },
];

export interface ConditionImpact {
  defensePenalty: number;
  peCostIncrease: number;
  movementRule: 'normal' | 'half' | '1.5m' | 'zero';
  getTestDiceMod: (
    attr: AttributeKey,
    opts?: { skillId?: string; isAttack?: boolean; isMelee?: boolean }
  ) => { diceDelta: number; reasons: string[] };
}

export function computeConditionEffects(activeIds: string[] = []): ConditionImpact {
  const set = new Set(activeIds);

  const hasIndefeso =
    set.has('indefeso') || set.has('inconsciente') || set.has('paralisado');
  const hasDesprevenido =
    set.has('desprevenido') ||
    set.has('surpreendido') ||
    set.has('cego') ||
    set.has('agarrado') ||
    set.has('atordoado');
  const hasVulneravel =
    set.has('vulneravel') ||
    set.has('fatigado') ||
    set.has('exausto') ||
    set.has('enredado');

  // Penalidades de defesa de condições não acumulam entre si (usa a mais severa)
  const defensePenalty = hasIndefeso
    ? 10
    : hasDesprevenido
      ? 5
      : hasVulneravel
        ? 2
        : 0;

  const peCostIncrease = set.has('alquebrado') ? 1 : 0;

  const movementRule: ConditionImpact['movementRule'] =
    set.has('imovel') ||
    set.has('agarrado') ||
    set.has('paralisado') ||
    set.has('inconsciente')
      ? 'zero'
      : set.has('caido')
        ? '1.5m'
        : set.has('lento') ||
            set.has('cego') ||
            set.has('enredado') ||
            set.has('exausto')
          ? 'half'
          : 'normal';

  const getTestDiceMod: ConditionImpact['getTestDiceMod'] = (attr, opts = {}) => {
    let diceDelta = 0;
    const reasons: string[] = [];

    // 1. Medo (Apavorado sobrescreve Abalado)
    if (set.has('apavorado')) {
      diceDelta -= 2;
      reasons.push('Apavorado (-2d20)');
    } else if (set.has('abalado')) {
      diceDelta -= 1;
      reasons.push('Abalado (-1d20)');
    }

    // 2. Física AGI/FOR/VIG (Debilitado/Exausto sobrescreve Fraco/Fatigado)
    if (attr === 'agi' || attr === 'for' || attr === 'vig') {
      if (set.has('debilitado') || set.has('exausto')) {
        diceDelta -= 2;
        reasons.push(
          set.has('exausto') ? 'Exausto (-2d20)' : 'Debilitado (-2d20)'
        );
      } else if (set.has('fraco') || set.has('fatigado')) {
        diceDelta -= 1;
        reasons.push(
          set.has('fatigado') ? 'Fatigado (-1d20)' : 'Fraco (-1d20)'
        );
      }
    }

    // 3. Mental INT/PRE (Esmorecido sobrescreve Frustrado)
    if (attr === 'int' || attr === 'pre') {
      if (set.has('esmorecido')) {
        diceDelta -= 2;
        reasons.push('Esmorecido (-2d20)');
      } else if (set.has('frustrado')) {
        diceDelta -= 1;
        reasons.push('Frustrado (-1d20)');
      }
    }

    // 4. Sentidos / Paralisia específicos
    if (set.has('cego') && (attr === 'agi' || attr === 'for')) {
      diceDelta -= 2;
      reasons.push('Cego (-2d20)');
    }

    if (opts.isAttack) {
      if (set.has('agarrado')) {
        diceDelta -= 1;
        reasons.push('Agarrado (-1d20)');
      }
      if (set.has('enredado')) {
        diceDelta -= 1;
        reasons.push('Enredado (-1d20)');
      }
      if (set.has('ofuscado')) {
        diceDelta -= 1;
        reasons.push('Ofuscado (-1d20)');
      }
      if (set.has('caido') && opts.isMelee) {
        diceDelta -= 2;
        reasons.push('Caído (-2d20 CaC)');
      }
    }

    if (opts.skillId === 'percepcao') {
      if (set.has('fascinado')) {
        diceDelta -= 2;
        reasons.push('Fascinado (-2d20)');
      } else if (set.has('ofuscado')) {
        diceDelta -= 1;
        reasons.push('Ofuscado (-1d20)');
      }
    }

    if (opts.skillId === 'reflexos' && hasDesprevenido) {
      diceDelta -= 2;
      reasons.push('Desprevenido (-2d20)');
    }

    if (opts.skillId === 'iniciativa' && set.has('surdo')) {
      diceDelta -= 2;
      reasons.push('Surdo (-2d20)');
    }

    return { diceDelta, reasons };
  };

  return {
    defensePenalty,
    peCostIncrease,
    movementRule,
    getTestDiceMod,
  };
}
