import { atom } from 'jotai';
import type { ClusterPlan } from '../calculatorFunctions/sizing/planCluster';
import type { KymaModules } from '../calculatorFunctions/sizing/planCluster';

export interface RecommendationContext {
  title: string;
  appCount: number;
  vmSizeLabel: string;
  nodes: number;
  maxNodes: number;
  autoscaling: boolean;
  loadPercent?: number;
  peakFactor?: number;
  plan: ClusterPlan;
  modules: KymaModules;
  cpuSized: boolean;
  description: string;
}

export const recommendationAtom = atom<RecommendationContext | null>(null);
