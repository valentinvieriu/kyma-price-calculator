import type {
  AgentAction,
  AgentComponent,
  createAgent,
} from '@ui-sdk/react/agent';
import { getDefaultStore } from 'jotai';
import { modeAtom } from '../../state/modeState';

type Agent = ReturnType<typeof createAgent>;

// SDK 'press' searches for a DOM button, which lives inside UI5's shadow root.
// Keep the browser contract and route it to the adapter's own command. Only
// allow 'activate' on the resolved button, never on a parent or menu.
const sdkActions = new Map([
  ['press', 'activate'],
  ['setValue', 'setValue'],
  ['setOpen', 'setOpen'],
]);

const buttons = new Set([
  'Settings',
  'Edit Pricing',
  'Pricing Settings',
  'Assumptions and Notes',
  'Add Application',
  'Open Advanced',
  'Fine-Tune in Advanced',
  'Use my answers again',
  'Your Estimate',
  'Cost Breakdown',
  'View Architecture Full Screen',
  'How This Is Calculated',
  'Add Pool',
  'Provider Settings',
  'Cloud & Region',
  'Use All Providers',
  'Check NFS Availability',
  'Check Snapshot Availability',
  'View WAF Rollout',
  // Adding is undone by setting a size or removing the row by hand; Remove
  // stays manual like Delete Pool.
  'Add Persistent Volume',
  'Add Shared File Storage',
  'Add Volume Snapshot',
  'Add Redis Cache',
  'Close',
]);

function supported(component: string, label: string, action: string) {
  const mode = getDefaultStore().get(modeAtom);
  if (mode === 'explain') return false;
  if (mode === 'explain-examples') {
    return (
      component === 'button' &&
      action === 'activate' &&
      label.startsWith('Open example ')
    );
  }
  switch (component) {
    case 'button':
      return (
        action === 'activate' &&
        (buttons.has(label) ||
          /^Apply Three Zones to Additional Pool [1-9]\d*$/.test(label) ||
          label.startsWith('About ') ||
          /^How .+ Is Priced$/.test(label))
      );
    case 'select':
      return action === 'setValue' || action === 'setOpen';
    case 'radio':
    case 'listbox':
    case 'tabs':
    case 'segmented-control':
    case 'number-input':
      return action === 'setValue';
    case 'collapsible':
    case 'dialog':
      return action === 'setOpen';
    default:
      return false;
  }
}

export function allow({
  component,
  label,
  action,
  args,
  confirm,
}: AgentAction) {
  if (confirm !== undefined || !label || !supported(component, label, action))
    return false;
  if (action === 'activate') return args.length === 0;
  if (args.length !== 1) return false;
  const [value] = args;
  if (action === 'setOpen')
    return typeof value === 'boolean' && (component !== 'dialog' || !value);
  if (component === 'number-input')
    return typeof value === 'number' && Number.isFinite(value);
  // Controlled choices validate membership against their live enabled options.
  return typeof value === 'string';
}

// Return an explicit projection. The bridge also knows row text, dialog
// contents, source paths and values from controls on previous pages.
function visible(entries: AgentComponent[]): AgentComponent[] {
  return entries.flatMap((entry) => {
    const {
      ref,
      component,
      label,
      actions,
      items,
      value,
      open,
      min,
      max,
      step,
      more,
    } = entry;
    if (
      !label ||
      entry.disabled ||
      entry.offPage ||
      entry.confirm !== undefined
    )
      return [];
    if (component === 'dialog' && !open) return [];
    const permitted = actions.filter((action) =>
      supported(component, label, action),
    );
    if (!permitted.length && component !== 'estimate') return [];
    return [
      {
        ref,
        component,
        label,
        actions: permitted.map((action) =>
          action === 'activate' ? 'press' : action,
        ),
        items,
        value,
        open,
        min,
        max,
        step,
        more,
      },
    ];
  });
}

export function pageAgent(agent: Agent): Agent {
  const snapshot = () => visible(agent.snapshot());
  return {
    ...agent,
    snapshot,
    async query(input) {
      if (input?.closed) return { error: 'Open the section first.' };
      const result = await agent.query(input);
      return Array.isArray(result)
        ? visible(result)
        : { error: 'Query a visible control by ref.' };
    },
    async act(input, options) {
      // Let the SDK reject unknown actions in sequence, preserving earlier edits.
      const steps = input.steps.map((step) => ({
        ...step,
        action: sdkActions.get(step.action) ?? '',
      }));
      const result = await agent.act({ steps }, options);
      const current = snapshot();
      const appeared = new Set(result.appeared.map(({ ref }) => ref));
      return {
        ok: result.ok,
        error: result.error && {
          step: result.error.step,
          message:
            'Action failed. Check the current controls and arguments. Earlier steps still apply.',
        },
        steps: result.steps.map(({ step, ref }) => ({ step, ref })),
        appeared: current.filter(({ ref }) => appeared.has(ref)),
        values: Object.fromEntries(
          current
            .filter((item) => item.value != null)
            .map((item) => [item.ref, item.value]),
        ),
      };
    },
  };
}
