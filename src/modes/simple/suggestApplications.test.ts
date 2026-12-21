import { expect, test } from 'vite-plus/test';
import {
  DICTATION_EXAMPLE,
  IMPORT_PROMPTS,
  suggestApplications,
} from './suggestApplications';
import { MIGRATION_SAMPLES } from './migrationSamples';

test.each([
  [IMPORT_PROMPTS[0].text, 'leave-requests'],
  [IMPORT_PROMPTS[1].text, 'invoice-processing'],
  [IMPORT_PROMPTS[2].text, 'online-store'],
  [DICTATION_EXAMPLE, 'factory-telemetry'],
])(
  'the import preview matches the corresponding Guided migration for %s',
  (text, id) => {
    const sample = MIGRATION_SAMPLES.find((entry) => entry.id === id)!;
    const { apps, services, loadPercent, peakFactor } = sample.answers;
    expect(suggestApplications(text)).toEqual({
      title: sample.title,
      changes: { apps, services, loadPercent, peakFactor },
      warnings: [],
    });
  },
);

test('manual configuration takes precedence over keywords and invalid manifests stay unapplied', () => {
  expect(suggestApplications('   ')).toBeNull();
  const bad = suggestApplications(
    'applications:\n- name: store\n  memory: not-valid',
  );
  expect(bad?.changes.apps).toHaveLength(0);
  expect(bad?.warnings.length).toBeGreaterThan(0);
  const edited = suggestApplications(
    'applications:\n- name: store\n  memory: 2G\n  instances: 4',
  );
  expect(edited?.changes.apps).toEqual([
    { name: 'store', memoryMb: 2048, instances: 4, vcpus: 0.5 },
  ]);
  expect(edited?.changes.loadPercent).toBeUndefined();
});
