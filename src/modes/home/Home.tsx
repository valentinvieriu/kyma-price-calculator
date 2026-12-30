import { useMemo, useState } from 'react';
import { useSetAtom } from 'jotai';
import { Card } from '@ui5/webcomponents-react/Card';
import { CardHeader } from '@ui5/webcomponents-react/CardHeader';
import { DynamicPage } from '@ui5/webcomponents-react/DynamicPage';
import { List } from '@ui5/webcomponents-react/List';
import { ListItemStandard } from '@ui5/webcomponents-react/ListItemStandard';
import { MessageStrip } from '@ui5/webcomponents-react/MessageStrip';
import { Title } from '@ui5/webcomponents-react/Title';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import Button from '../../ui/actions/Button';
import { modeAtom } from '../../state/modeState';
import { useDocumentTitle } from '../../utils/documentTitle';
import { formatNumber, plural } from '../../utils/format';
import { memoryLabel } from '../simple/guidedChoices';
import { applyDescriptionToAdvancedAtom } from '../simple/guidedActions';
import { suggestApplications } from '../simple/suggestApplications';
import DescriptionField from './DescriptionField';
import './Home.css';

export default function Home() {
  const [text, setText] = useState('');
  const setMode = useSetAtom(modeAtom);
  const applyDescription = useSetAtom(applyDescriptionToAdvancedAtom);
  const preview = useMemo(() => suggestApplications(text), [text]);
  const changes = preview?.changes;

  useDocumentTitle('Kyma Configurator');

  return (
    <FloorplanFrame>
      <DynamicPage hidePinButton>
        <div className="home">
          <header className="home-heading">
            <Title level="H1" size="H3" wrappingType="Normal">
              Configure and Estimate the Cost of Your Kyma Cluster
            </Title>
          </header>

          <div className="home-cards">
            <Card header={<CardHeader titleText="Application Description" />}>
              <DescriptionField value={text} onChange={setText} />
            </Card>

            {preview?.warnings.map((warning) => (
              <MessageStrip
                key={warning}
                design={changes?.apps.length ? 'Critical' : 'Negative'}
                hideCloseButton
              >
                {warning}
              </MessageStrip>
            ))}

            {preview && changes && changes.apps.length > 0 && (
              <Card
                header={
                  <CardHeader
                    titleText="Detected Applications"
                    subtitleText={
                      preview.title +
                      ' · ' +
                      plural(changes.apps.length, 'application') +
                      (changes.loadPercent !== undefined
                        ? ` · ${Math.round(changes.loadPercent)}% load`
                        : '')
                    }
                  />
                }
              >
                <List
                  separators="Inner"
                  accessibleName="Detected applications"
                  role="status"
                >
                  {changes.apps.map((app, index) => (
                    <ListItemStandard
                      key={index}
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
              </Card>
            )}
            <p className="home-notice">
              Suggestions are computed locally — no data leaves your device.
            </p>
          </div>

          <div className="home-ctas">
            <Button
              design="Emphasized"
              disabled={!changes?.apps.length}
              onClick={() => {
                if (changes && preview)
                  applyDescription({ changes, preview, text });
              }}
            >
              Build from This Definition
            </Button>
            <Button design="Transparent" onClick={() => setMode('advanced')}>
              Start from Scratch
            </Button>
          </div>
        </div>
      </DynamicPage>
    </FloorplanFrame>
  );
}
