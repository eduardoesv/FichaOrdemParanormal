export type AttributeKey = 'agi' | 'for' | 'int' | 'pre' | 'vig';

export type TrainingDegree = 0 | 5 | 10 | 15;

export type AgentRank =
  | 'Recruta'
  | 'Operador'
  | 'Agente Especial'
  | 'Oficial de Operações'
  | 'Agente de Elite';

export type CreditLimit = 'Baixo' | 'Médio' | 'Alto' | 'Ilimitado';

export type SheetAccent = 'purple' | 'crimson' | 'cyan' | 'emerald' | 'amber';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
}

export interface AgentAttributes {
  agi: number;
  for: number;
  int: number;
  pre: number;
  vig: number;
}

export interface AgentSkill {
  id: string;
  name: string;
  attribute: AttributeKey;
  training: TrainingDegree;
  other: number;
  trainedOnly?: boolean;
  loadPenalty?: boolean;
}

export interface AgentAttack {
  id: string;
  name: string;
  skillId: string; // ex: 'luta' ou 'pontaria'
  attackBonus: number;
  damage: string; // ex: '1d10'
  critical: string; // ex: '19/x2' ou '17'
  range: string;
  damageType: string;
  notes: string;
}

export interface AgentAbility {
  id: string;
  name: string;
  category: string;
  cost: string;
  description: string;
  source?: string;
  active?: boolean;
}

export interface AgentRitual {
  id: string;
  name: string;
  element: string;
  circle: number;
  execution: string;
  range: string;
  target: string;
  duration: string;
  resistance: string;
  description: string;
  discente: string;
  verdadeiro: string;
  discenteCost?: number;
  verdadeiroCost?: number;
  normalRoll: string;
  discenteRoll: string;
  verdadeiroRoll: string;
  symbolUrl?: string | null;
  source?: string;
  inGrimoire?: boolean;
}

export interface AppliedItemMod {
  id: string;
  name: string;
  kind: 'modificacao' | 'maldicao';
  category: string;
  element?: string;
  description: string;
  source?: string;
  active?: boolean;
  /** Delta numérico aplicado pela automação (usado para reverter com exatidão) */
  appliedDelta?: number;
}

export interface AgentInventoryItem {
  id: string;
  name: string;
  type:
    | 'Arma'
    | 'Munição'
    | 'Proteção'
    | 'Geral'
    | 'Item Paranormal'
    | 'Item Amaldiçoado';
  proficiency?: string;
  grip?: string;
  category: '0' | 'I' | 'II' | 'III' | 'IV';
  spaces: number;
  equipped: boolean;
  damage?: string;
  secondaryDamage?: string;
  critical?: string;
  critThreshold?: number;
  critMultiplier?: number;
  range?: string;
  damageType?: string;
  defenseBonus?: number;
  /** Perícia vinculada (Vestimenta, Utensílio, Kit de Perícia, etc.) */
  skillBonusTarget?: string;
  skillBonusValue?: number;
  /** 2ª perícia vinculada (modificação Função Adicional) */
  secondarySkillBonusTarget?: string;
  secondarySkillBonusValue?: number;
  /** Atributo customizado para ataque/dano em Combate (ex: Arma Ágil, Lâmina Paranormal) */
  attackAttribute?: AttributeKey;
  addAttrToDamage?: boolean;
  imageUrl?: string;
  modifications?: string[];
  appliedMods?: AppliedItemMod[];
  description: string;
  source?: string;
}

export interface AgentDescription {
  notes: string;
  appearance: string;
  personality: string;
  history: string;
  objective: string;
}

export interface ActiveSheetEffect {
  id: string;
  sourceId: string;
  sourceName: string;
  sourceKind: 'ability' | 'ritual';
  tierLabel?: string;
  element?: string;
  peCost: number;
  targetWeaponId?: string;
  grantedWeapon?: {
    name: string;
    damage: string;
    critThreshold: number;
    critMultiplier: number;
    damageType: string;
    grip: string;
    attackAttribute?: AttributeKey;
    addAttrToDamage?: boolean;
  };
  weaponExtraDamage?: {
    formula: string;
    type: string;
    multiplyOnCrit?: boolean;
  };
  weaponAttackBonus?: number;
  weaponThreatBonus?: number;
  weaponMultBonus?: number;
  defenseBonus?: number;
  allSkillsBonus?: number;
  attackBonus?: number;
  meleeDamageBonus?: number;
  sensoryDiceBonus?: number;
  notes?: string;
}

export interface AgentSheet {
  id: string;
  agentCode?: string; // ex: 'AG-482917' (único entre todos os jogadores)
  ownerUid: string;
  ownerName: string;
  name: string;
  playerName: string;
  avatarUrl: string;
  origin: string;
  className: string;
  trailName: string;
  useDetermination?: boolean; // true = Pontos de Determinação (PD) no lugar de Sanidade + PE
  separateLevelAndNex?: boolean; // true = Nível e NEX separados (SaH)
  autoConsumeRitualPe?: boolean; // true = consome PE/PD automaticamente ao rolar dados de rituais
  useHorrorRules?: boolean; // legado (fallback para fichas antigas)
  level: number;
  stage?: number; // 1..5 para a classe Sobrevivente
  survivorOrigin?: {
    stagesCompleted: number;
    trailName: string;
    transitionClass: 'Combatente' | 'Especialista' | 'Ocultista';
  };
  nex: number;
  pePerTurn: number;
  movementMeters: number;
  attributes: AgentAttributes;
  hp: { current: number; max: number };
  pe: { current: number; max: number };
  san: { current: number; max: number };
  pd: { current: number; max: number };
  /** Marcadores de 3 turnos zerados (morrendo / enlouquecendo) para Vida, Sanidade e Determinação */
  zeroTrackers?: {
    hp: [boolean, boolean, boolean];
    san: [boolean, boolean, boolean];
    pd: [boolean, boolean, boolean];
  };
  defenseEquip: number;
  defenseOther: number;
  protectionText: string;
  resistancesText: string;
  proficienciesText: string;
  skills: AgentSkill[];
  attacks: AgentAttack[];
  /** Atributo base do Ataque Desarmado (padrão FOR, ou AGI com Artista Marcial, alterável ex: Amaldiçoar Arma) */
  unarmedAttribute?: AttributeKey;
  /** IDs das condições/debuffs ativos no agente (ex: ['abalado', 'vulneravel']) */
  conditions?: string[];
  /** Efeitos sustentados / de cena ativos (ex: Arma de Sangue, Amaldiçoar Arma, Armadura de Sangue) */
  activeEffects?: ActiveSheetEffect[];
  abilities: AgentAbility[];
  rituals: AgentRitual[];
  ritualDTMod: number;
  prestigePoints: number;
  rank: AgentRank;
  creditLimit: CreditLimit;
  itemLimits: [number, number, number, number]; // Cat I, II, III, IV
  loadMod: number;
  inventory: AgentInventoryItem[];
  description: AgentDescription;
  accent: SheetAccent;
  createdAt: number;
  updatedAt: number;
}

export interface RollToastEntry {
  id: string;
  label: string;
  formula: string;
  rolls: number[];
  chosen?: number;
  bonus: number;
  total: number;
  isCrit?: boolean;
  isFumble?: boolean;
  timestamp: number;
}
