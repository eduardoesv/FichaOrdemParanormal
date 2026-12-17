import classesRaw from './classes.json';
import equipamentosRaw from './equipamentos.json';
import habilidadesRaw from './habilidades.json';
import modificacoesRaw from './modificacoes.json';
import origensRaw from './origens.json';
import rituaisRaw from './rituais.json';
import type {
  AgentRank,
  AgentSkill,
  CreditLimit,
} from '../types';

export interface CatalogOrigin {
  id: string;
  name: string;
  description: string;
  trainedSkills: string;
  /** Perícias treinadas fixas (sem escolha) — usadas para marcar treinamento automaticamente. */
  fixedSkills: string[];
  powerName: string;
  powerDescription: string;
  source: string;
}

export interface CatalogTrail {
  id: string;
  name: string;
  source: string;
}

export interface CatalogClass {
  name: string;
  pvInitial: number;
  pvPerLevel: number;
  peInitial: number;
  pePerLevel: number;
  sanInitial: number;
  sanPerLevel: number;
  pdInitial: number;
  pdPerLevel: number;
  proficiencies: string;
  source?: string;
  trails: CatalogTrail[];
}

export interface CatalogAbility {
  id: string;
  name: string;
  category: string;
  element: string;
  prerequisite: string;
  description: string;
  source: string;
}

export interface CatalogRitual {
  id: string;
  name: string;
  element: string;
  elements: string[];
  circle: number;
  execution: string;
  range: string;
  target: string;
  duration: string;
  resistance: string;
  description: string;
  discente: string;
  verdadeiro: string;
  normalRoll: string | null;
  discenteRoll: string | null;
  verdadeiroRoll: string | null;
  symbolUrl: string | null;
  source: string;
}

export interface CatalogEquipment {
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
  element?: string;
  category: '0' | 'I' | 'II' | 'III' | 'IV';
  damage?: string;
  critical?: string;
  range?: string;
  damageType?: string;
  defenseBonus?: number;
  spaces: number;
  description: string;
  source: string;
}

export interface CatalogModOrCurse {
  id: string;
  name: string;
  category: string;
  element: string;
  prerequisite: string;
  description: string;
  source: string;
}

export const ORIGENS = origensRaw as CatalogOrigin[];
export const CLASSES = classesRaw as CatalogClass[];
export const HABILIDADES = habilidadesRaw as CatalogAbility[];
export const RITUAIS = rituaisRaw as CatalogRitual[];
export const EQUIPAMENTOS = equipamentosRaw as CatalogEquipment[];
export const MODIFICACOES = modificacoesRaw as CatalogModOrCurse[];

export function createDefaultSkills(): AgentSkill[] {
  return [
    { id: 'acrobacia', name: 'Acrobacia', attribute: 'agi', training: 0, other: 0, loadPenalty: true },
    { id: 'adestramento', name: 'Adestramento', attribute: 'pre', training: 0, other: 0, trainedOnly: true },
    { id: 'artes', name: 'Artes', attribute: 'pre', training: 0, other: 0, trainedOnly: true },
    { id: 'atletismo', name: 'Atletismo', attribute: 'for', training: 0, other: 0 },
    { id: 'atualidades', name: 'Atualidades', attribute: 'int', training: 0, other: 0 },
    { id: 'ciencias', name: 'Ciências', attribute: 'int', training: 0, other: 0, trainedOnly: true },
    { id: 'crime', name: 'Crime', attribute: 'agi', training: 0, other: 0, trainedOnly: true, loadPenalty: true },
    { id: 'diplomacia', name: 'Diplomacia', attribute: 'pre', training: 0, other: 0 },
    { id: 'enganacao', name: 'Enganação', attribute: 'pre', training: 0, other: 0 },
    { id: 'fortitude', name: 'Fortitude', attribute: 'vig', training: 0, other: 0 },
    { id: 'furtividade', name: 'Furtividade', attribute: 'agi', training: 0, other: 0, loadPenalty: true },
    { id: 'iniciativa', name: 'Iniciativa', attribute: 'agi', training: 0, other: 0 },
    { id: 'intimidacao', name: 'Intimidação', attribute: 'pre', training: 0, other: 0 },
    { id: 'intuicao', name: 'Intuição', attribute: 'pre', training: 0, other: 0 },
    { id: 'investigacao', name: 'Investigação', attribute: 'int', training: 0, other: 0 },
    { id: 'luta', name: 'Luta', attribute: 'for', training: 0, other: 0 },
    { id: 'medicina', name: 'Medicina', attribute: 'int', training: 0, other: 0 },
    { id: 'ocultismo', name: 'Ocultismo', attribute: 'int', training: 0, other: 0, trainedOnly: true },
    { id: 'percepcao', name: 'Percepção', attribute: 'pre', training: 0, other: 0 },
    { id: 'pilotagem', name: 'Pilotagem', attribute: 'agi', training: 0, other: 0, trainedOnly: true },
    { id: 'pontaria', name: 'Pontaria', attribute: 'agi', training: 0, other: 0 },
    { id: 'profissao', name: 'Profissão', attribute: 'int', training: 0, other: 0, trainedOnly: true },
    { id: 'reflexos', name: 'Reflexos', attribute: 'agi', training: 0, other: 0 },
    { id: 'religiao', name: 'Religião', attribute: 'pre', training: 0, other: 0, trainedOnly: true },
    { id: 'sobrevivencia', name: 'Sobrevivência', attribute: 'int', training: 0, other: 0 },
    { id: 'tatica', name: 'Tática', attribute: 'int', training: 0, other: 0, trainedOnly: true },
    { id: 'tecnologia', name: 'Tecnologia', attribute: 'int', training: 0, other: 0, trainedOnly: true },
    { id: 'vontade', name: 'Vontade', attribute: 'pre', training: 0, other: 0 },
  ];
}

export const RANK_PRESETS: Record<
  AgentRank,
  { credit: CreditLimit; limits: [number, number, number, number] }
> = {
  Recruta: { credit: 'Baixo', limits: [2, 0, 0, 0] },
  Operador: { credit: 'Médio', limits: [3, 1, 0, 0] },
  'Agente Especial': { credit: 'Médio', limits: [3, 2, 1, 0] },
  'Oficial de Operações': { credit: 'Alto', limits: [3, 3, 2, 1] },
  'Agente de Elite': { credit: 'Ilimitado', limits: [3, 3, 3, 2] },
};
