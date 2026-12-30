import { useSetAtom } from 'jotai';
import { DynamicPage } from '@ui5/webcomponents-react/DynamicPage';
import { Tag } from '@ui5/webcomponents-react/Tag';
import { Title } from '@ui5/webcomponents-react/Title';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import { modeAtom } from '../../state/modeState';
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
              How should we estimate your runtime costs?
            </Title>
          </header>
          <div className="home-paths">
            <button
              className="home-path kpc-surface"
              aria-labelledby="home-guided"
              onClick={startApplications}
            >
              <Tag
                className="home-badge"
                design="Set1"
                colorScheme="5"
                hideStateIcon
              >
                Guided
              </Tag>
              <ApplicationIllustration />
              <div className="home-details">
                <Title
                  level="H2"
                  size="H3"
                  id="home-guided"
                  wrappingType="Normal"
                >
                  Define Applications
                </Title>
              </div>
            </button>
            <button
              className="home-path home-advanced kpc-surface"
              aria-labelledby="home-advanced"
              onClick={() => setMode('advanced')}
            >
              <Tag
                className="home-badge"
                design="Set1"
                colorScheme="6"
                hideStateIcon
              >
                Advanced
              </Tag>
              <ClusterIllustration />
              <div className="home-details">
                <Title
                  level="H2"
                  size="H3"
                  id="home-advanced"
                  wrappingType="Normal"
                >
                  Define Cluster Configuration
                </Title>
              </div>
            </button>
          </div>
        </div>
      </DynamicPage>
    </FloorplanFrame>
  );
}
