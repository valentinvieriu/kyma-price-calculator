import { atom } from 'jotai';
import { historyPushAtom, modeAtom } from '../../state/modeState';
import { configSnapshotAtom } from '../../state/configSnapshot';
import { recommendationAtom } from '../../state/recommendationState';
import {
  guidedAnswersAtom,
  guidedPlan,
  guidedSnapshot,
  startingAnswers,
  type Priority,
} from './guidedState';
import type { ApplicationImport, ImportPreview } from './suggestApplications';

export const startApplicationsAtom = atom(null, (get, set) => {
  if (get(guidedAnswersAtom)) return;
  // Back should return to the start, preserving any previous estimate.
  set(historyPushAtom);
  set(modeAtom, 'simple');
  set(guidedAnswersAtom, startingAnswers());
});

// Confirming a replacement is a checkpoint. Changing the draft or cancelling
// never writes the estimate and Back restores the previous application list.
export const importApplicationsAtom = atom(
  null,
  (get, set, changes: ApplicationImport) => {
    const current = get(guidedAnswersAtom);
    if (!current || !changes.apps.length) return;
    const next = { ...current, ...changes };
    if (JSON.stringify(current) === JSON.stringify(next)) return;
    set(historyPushAtom);
    set(guidedAnswersAtom, next);
  },
);

// From the home page: apply an import description directly to Advanced mode,
// pre-configuring the cluster from the Guided recommendation engine and
// storing the context so Advanced can explain its starting point.
export const applyDescriptionToAdvancedAtom = atom(
  null,
  (
    _get,
    set,
    {
      changes,
      preview,
      text,
      priority,
      peakFactor: peakOverride,
    }: {
      changes: ApplicationImport;
      preview: ImportPreview;
      text: string;
      priority?: Priority;
      peakFactor?: number;
    },
  ) => {
    if (!changes.apps.length) return;
    const answers = {
      ...startingAnswers('cloud-foundry'),
      ...changes,
      sizing: 'apps' as const,
      ...(priority !== undefined && { priority }),
      ...(peakOverride !== undefined && { peakFactor: peakOverride }),
    };
    const plan = guidedPlan(answers);
    const snapshot = guidedSnapshot(answers, plan);
    set(configSnapshotAtom, snapshot);
    set(recommendationAtom, {
      title: preview.title,
      appCount: changes.apps.length,
      vmSizeLabel: `${plan.vmSize.vcpus} vCPU · ${plan.vmSize.memoryGib} GiB RAM`,
      nodes: plan.nodes,
      maxNodes: plan.peak.nodes,
      autoscaling: plan.peak.nodes > plan.nodes,
      loadPercent: changes.loadPercent,
      peakFactor: changes.peakFactor,
      plan,
      modules: answers.modules,
      cpuSized: answers.sizing === 'apps',
      description: text,
    });
    set(modeAtom, 'advanced');
  },
);
