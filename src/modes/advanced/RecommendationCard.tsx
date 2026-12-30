import { useMemo, useState } from 'react';
import { useAtomValue, useSetAtom } from 'jotai';
import { Card } from '@ui5/webcomponents-react/Card';
import { CardHeader } from '@ui5/webcomponents-react/CardHeader';
import { Label } from '@ui5/webcomponents-react/Label';
import { List } from '@ui5/webcomponents-react/List';
import { ListItemStandard } from '@ui5/webcomponents-react/ListItemStandard';
import { MessageStrip } from '@ui5/webcomponents-react/MessageStrip';
import { Text } from '@ui5/webcomponents-react/Text';
import Button from '../../ui/actions/Button';
import Dialog from '../../ui/overlays/Dialog';
import ClusterWhy from '../simple/ClusterWhy';
import DescriptionField from '../home/DescriptionField';
import { recommendationAtom } from '../../state/recommendationState';
import { applyDescriptionToAdvancedAtom } from '../simple/guidedActions';
import { suggestApplications } from '../simple/suggestApplications';
import { loadProfileLabel } from '../../state/nodes/loadProfiles';
import { memoryLabel } from '../simple/guidedChoices';
import { formatNumber, plural } from '../../utils/format';
import { ANCHORS } from '../../components/anchors';
import './RecommendationCard.css';

export default function RecommendationCard() {
  const rec = useAtomValue(recommendationAtom);
  const applyDescription = useSetAtom(applyDescriptionToAdvancedAtom);
  const [editOpen, setEditOpen] = useState(false);
  const [editText, setEditText] = useState('');

  const editPreview = useMemo(() => suggestApplications(editText), [editText]);

  if (!rec) return null;

  const clusterDesc = rec.autoscaling
    ? `${rec.nodes}–${rec.maxNodes} nodes, ${rec.vmSizeLabel} each`
    : `${rec.nodes} ${plural(rec.nodes, 'node')}, ${rec.vmSizeLabel} each`;

  const peakValue =
    rec.peakFactor != null && rec.peakFactor > 1
      ? `${rec.peakFactor}× Traffic`
      : null;

  const loadValue =
    rec.loadPercent != null
      ? loadProfileLabel(rec.loadPercent) +
        (peakValue ? ` · ${peakValue} at Peak` : '')
      : null;

  const attrs: { label: string; value: string }[] = [
    {
      label: 'Workload',
      value: `${rec.title} · ${plural(rec.appCount, 'application')}`,
    },
    ...(loadValue ? [{ label: 'Load', value: loadValue }] : []),
    { label: 'Cluster', value: clusterDesc },
  ];

  const handleEdit = () => {
    setEditText(rec.description);
    setEditOpen(true);
  };

  const handleApply = () => {
    const preview = editPreview;
    if (preview?.changes?.apps.length) {
      applyDescription({ changes: preview.changes, preview, text: editText });
      setEditOpen(false);
    }
  };

  return (
    <>
      <Card
        id={ANCHORS.appDescription}
        header={
          <CardHeader
            titleText="Application Description"
            action={
              <Button
                icon="edit"
                design="Transparent"
                accessibleName="Re-describe"
                onClick={handleEdit}
              />
            }
          />
        }
      >
        <dl className="rec-attrs">
          {attrs.map(({ label, value }) => (
            <div key={label} className="rec-attr">
              <dt>
                <Label showColon wrappingType="None">
                  {label}
                </Label>
              </dt>
              <dd>
                <Text>{value}</Text>
              </dd>
            </div>
          ))}
        </dl>
        <div className="rec-why">
          <ClusterWhy
            plan={rec.plan}
            modules={rec.modules}
            cpu={rec.cpuSized}
            title="Sizing Explanation"
          />
        </div>
      </Card>

      <Dialog
        open={editOpen}
        onClose={() => setEditOpen(false)}
        headerText="Application Description"
        className="rec-edit-dialog"
        footer={
          <>
            <Button
              design="Emphasized"
              disabled={!editPreview?.changes?.apps.length}
              onClick={handleApply}
            >
              Apply
            </Button>
            <Button design="Transparent" onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
          </>
        }
      >
        <div className="rec-edit-cards">
          <DescriptionField value={editText} onChange={setEditText} />
          {editPreview?.warnings.map((warning) => (
            <MessageStrip
              key={warning}
              design={
                editPreview.changes?.apps.length ? 'Critical' : 'Negative'
              }
              hideCloseButton
            >
              {warning}
            </MessageStrip>
          ))}
          {editPreview?.changes && editPreview.changes.apps.length > 0 && (
            <>
              <div className="rec-edit-heading">
                <span className="rec-edit-heading-title">
                  Detected Applications
                </span>
                <span className="rec-edit-heading-sub">
                  {editPreview.title +
                    ' · ' +
                    plural(editPreview.changes.apps.length, 'application') +
                    (editPreview.changes.loadPercent !== undefined
                      ? ` · ${Math.round(editPreview.changes.loadPercent)}% load`
                      : '')}
                </span>
              </div>
              <List
                separators="Inner"
                accessibleName="Detected applications"
                role="status"
              >
                {editPreview.changes.apps.map((app, i) => (
                  <ListItemStandard
                    key={i}
                    type="Inactive"
                    text={
                      app.name +
                      (app.instances > 1
                        ? ` × ${formatNumber(app.instances)}`
                        : '')
                    }
                    additionalText={`${formatNumber(app.vcpus!, 3)} vCPU · ${memoryLabel(app.memoryMb)}`}
                  />
                ))}
              </List>
            </>
          )}
        </div>
      </Dialog>
    </>
  );
}
