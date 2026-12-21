import {
  Table,
  TableCell,
  TableGroupRow,
  TableHeaderCell,
  TableHeaderRow,
  TableRow,
} from '@ui5/webcomponents-react';
import Button from '../../../ui/actions/Button';
import {
  MIGRATION_SAMPLES,
  sampleSummary,
} from '../../simple/migrationSamples';
import { EXAMPLE_GROUPS, EXAMPLES, ExplainExample } from './examples';
import type { Scenario } from './links';

// Only Explain payloads belong in the JSON builder.
const groups = [
  {
    id: 'migration',
    title: 'Application Migrations in Guided',
    rows: MIGRATION_SAMPLES,
  },
  ...EXAMPLE_GROUPS.map((group) => ({
    ...group,
    rows: EXAMPLES.filter((example) => example.group === group.id),
  })),
];

// What the link of an example carries, in a few words.
function carries(example: Scenario): string {
  if (example.group === 'migration') return sampleSummary(example.answers);
  if (example.group === 'bill') return 'Usage statement';
  if (example.group === 'pair') return 'Usage statement, configuration';
  if (example.group === 'estimate') return 'Configuration';
  if (example.group === 'edit') return 'Configuration, opens in Advanced';
  const parts = [
    example.usageText !== undefined && 'Statement that is not JSON',
    example.usage !== undefined && 'Usage statement',
    example.configText !== undefined && 'Configuration that is not JSON',
    example.config !== undefined && 'Configuration',
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : 'Nothing';
}

interface Props {
  onEdit: (example: ExplainExample) => void;
  onCopy: (example: Scenario) => void;
  onOpen: (example: Scenario) => void;
}

// Every example, grouped, with what it exercises and what to do with it.
export default function ScenarioTable({ onEdit, onCopy, onOpen }: Props) {
  return (
    <Table
      className="examples-table"
      accessibleName="Scenarios"
      overflowMode="Popin"
      headerRow={
        <TableHeaderRow sticky>
          <TableHeaderCell minWidth="18rem" popinText="Scenario">
            Scenario
          </TableHeaderCell>
          <TableHeaderCell
            width="14rem"
            minWidth="10rem"
            importance={-1}
            popinText="Link Carries"
          >
            Link Carries
          </TableHeaderCell>
          <TableHeaderCell
            width="17rem"
            minWidth="17rem"
            horizontalAlign="End"
            popinText="Actions"
          >
            Actions
          </TableHeaderCell>
        </TableHeaderRow>
      }
    >
      {groups.flatMap((group) => [
        <TableGroupRow key={group.id}>{group.title}</TableGroupRow>,
        ...group.rows.map((example) => (
          <TableRow key={example.id} rowKey={example.id}>
            <TableCell>
              <span className="examples-what">
                <strong>{example.title}</strong>
                <span>{example.exercises}</span>
              </span>
            </TableCell>
            <TableCell>{carries(example)}</TableCell>
            <TableCell horizontalAlign="End">
              <span className="examples-actions">
                {example.group !== 'migration' && (
                  <Button
                    design="Transparent"
                    data-agent-hidden
                    accessibleName={`Edit ${example.title}`}
                    onClick={() => onEdit(example)}
                  >
                    Edit
                  </Button>
                )}
                <Button
                  design="Transparent"
                  data-agent-hidden
                  accessibleName={`Copy Link of ${example.title}`}
                  onClick={() => onCopy(example)}
                >
                  Copy Link
                </Button>
                <Button
                  design="Transparent"
                  accessibleName={`Open example ${example.title}`}
                  onClick={() => onOpen(example)}
                >
                  {example.group === 'migration' ? 'Open in Guided' : 'Open'}
                </Button>
              </span>
            </TableCell>
          </TableRow>
        )),
      ])}
    </Table>
  );
}
