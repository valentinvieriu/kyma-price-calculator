import config from '../../config.json';
import { GuidedAnswers, guidedPeakNodes } from './guidedState';
import { ClusterPlan } from '../../calculatorFunctions/sizing/planCluster';

// What someone enters when creating the Kyma runtime, under the names its
// provisioning parameters use.
export function provisionParameters(answers: GuidedAnswers, plan: ClusterPlan) {
  return {
    machineType: config.nodeConfig.MachineTypes[0].value,
    vmSize: plan.vmSize.value,
    autoScalerMin: plan.nodes,
    autoScalerMax: guidedPeakNodes(answers, plan),
    // Without the object SAP provisions the default modules (Istio, API
    // Gateway and the SAP BTP Operator).
    ...(answers.modules === 'minimal' && {
      modules: { list: [{ name: 'btp-operator' }] },
    }),
  };
}

export type ProvisionParameters = ReturnType<typeof provisionParameters>;

// The parameters as text, to paste next to the provisioning form.
export const provisionText = (
  answers: GuidedAnswers,
  provision: ProvisionParameters,
) =>
  [
    `machineType: ${provision.machineType}`,
    `vmSize: ${provision.vmSize}`,
    `autoScalerMin: ${provision.autoScalerMin}`,
    `autoScalerMax: ${provision.autoScalerMax}`,
    ...(answers.modules === 'minimal' ? ['modules: btp-operator'] : []),
    ...(answers.dataGib > 0 ? [`storage: ${answers.dataGib} GiB`] : []),
  ].join('\n');
