import { useAtomValue, useSetAtom } from 'jotai';
import { DynamicPage } from '@ui5/webcomponents-react/DynamicPage';
import { Title } from '@ui5/webcomponents-react/Title';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import config from '../../config.json';
import { modeAtom } from '../../state/modeState';
import Button from '../../ui/actions/Button';
import ListChoice from '../../ui/fields/ListChoice';
import { useDocumentTitle } from '../../utils/documentTitle';
import { chooseOriginAtom } from '../simple/guidedActions';
import { guidedAnswersAtom } from '../simple/guidedState';
import { ApplicationIllustration, ClusterIllustration } from './Illustrations';
import './Home.css';

const origins = [
  {
    value: 'cloud-foundry',
    label: 'Migrate from Cloud Foundry',
    icon: 'cloud',
  },
  { value: 'new', label: 'Plan a New Workload', icon: 'lightbulb' },
] as const;

export default function Home() {
  const answers = useAtomValue(guidedAnswersAtom);
  const chooseOrigin = useSetAtom(chooseOriginAtom);
  const setMode = useSetAtom(modeAtom);
  useDocumentTitle('Starting Point');

  return (
    <FloorplanFrame>
      <DynamicPage hidePinButton>
        <div className="home">
          <header className="home-heading">
            <Title level="H1" size="H2" wrappingType="Normal">
              What Are You Starting With?
            </Title>
            <p>
              Estimate your Kyma runtime costs in {config.CurrencyCode} and
              Capacity Units (CU).
            </p>
          </header>
          <div className="home-paths">
            <section
              className="home-path kpc-surface"
              aria-labelledby="home-guided"
            >
              <ApplicationIllustration />
              <div className="home-details">
                <span className="home-mode">Guided</span>
                <Title
                  level="H2"
                  size="H3"
                  id="home-guided"
                  wrappingType="Normal"
                >
                  Start With Applications
                </Title>
              </div>
              <p>
                Describe your applications and their memory needs. We’ll
                recommend a cluster and estimate its cost.
              </p>
              <ListChoice
                accessibleName="Starting point"
                navigates
                options={origins}
                value={answers?.origin ?? null}
                onChange={chooseOrigin}
              />
            </section>
            <section
              className="home-path home-advanced kpc-surface"
              aria-labelledby="home-advanced"
            >
              <ClusterIllustration />
              <div className="home-details">
                <span className="home-mode">Advanced</span>
                <Title
                  level="H2"
                  size="H3"
                  id="home-advanced"
                  wrappingType="Normal"
                >
                  Configure a Cluster
                </Title>
              </div>
              <p>
                Choose node pools, VM sizes, autoscaling limits and storage. See
                how each change affects the cost.
              </p>
              <Button
                design="Emphasized"
                endIcon="arrow-right"
                onClick={() => setMode('advanced')}
              >
                Open Advanced
              </Button>
            </section>
          </div>
        </div>
      </DynamicPage>
    </FloorplanFrame>
  );
}
