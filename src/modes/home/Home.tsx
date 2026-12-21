import { useSetAtom } from 'jotai';
import { DynamicPage } from '@ui5/webcomponents-react/DynamicPage';
import { Title } from '@ui5/webcomponents-react/Title';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import config from '../../config.json';
import { modeAtom } from '../../state/modeState';
import Button from '../../ui/actions/Button';
import { useDocumentTitle } from '../../utils/documentTitle';
import { startApplicationsAtom } from '../simple/guidedActions';
import { ApplicationIllustration, ClusterIllustration } from './Illustrations';
import './Home.css';

export default function Home() {
  const startApplications = useSetAtom(startApplicationsAtom);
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
                Tell us how much CPU, memory and storage your apps need. Compare
                the cost of shared and dedicated nodes.
              </p>
              <Button
                design="Emphasized"
                endIcon="arrow-right"
                onClick={startApplications}
              >
                Open Guided
              </Button>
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
