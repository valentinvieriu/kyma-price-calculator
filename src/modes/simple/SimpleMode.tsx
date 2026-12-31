import LegalDisclaimer from '../../components/PageLayout/LegalDisclaimer';
import { useAtomValue, useSetAtom } from 'jotai';
import { DynamicPage, MessageStrip } from '@ui5/webcomponents-react';
import Link from '../../ui/actions/Link';
import useAnnounceTotal from '../../components/common/useAnnounceTotal';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import { LinkProblemStrip } from '../../components/PageLayout/PageTitle';
import useMediaQuery from '../../components/common/useMediaQuery';
import { useDocumentTitle } from '../../utils/documentTitle';
import GuidedEstimate, { CompactEstimate } from './GuidedEstimate';
import Provisioning from '../../components/common/Provisioning';
import GuidedStart from './GuidedStart';
import GuidedForm from './GuidedForm';
import {
  type GuidedAnswers,
  guidedAnswersAtom,
  guidedInSyncAtom,
} from './guidedState';
import ExportButtons from '../../components/Summary/ExportButtons';
import { resetWithHistoryAtom } from '../advanced/advancedActions';
import {
  configSnapshotAtom,
  isDefaultSnapshot,
} from '../../state/configSnapshot';
import { selectedScenarioAtom } from '../../state/scenarioState';
import { hasNetworkPreviewAtom } from '../../state/architecture';
import Tabs from '../../ui/fields/Tabs';
import Select from '../../ui/fields/Select';
import { guidedTabs } from './guidedActiveSection';
import useGuidedActiveSection from './useGuidedActiveSection';
import scrollToElement from '../../utils/scrollTo';
import './SimpleMode.css';

// Said when the configuration was changed elsewhere, e.g. fine-tuned in
// Advanced: the answers no longer describe it.
function AnswerFeedback({ answers }: { answers: GuidedAnswers }) {
  const setAnswers = useSetAtom(guidedAnswersAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  useAnnounceTotal('estimated');
  if (inSync) return null;

  return (
    <MessageStrip className="guided-drift" design="Critical" hideCloseButton>
      This estimate was changed in Advanced, so the answers below no longer
      describe it.{' '}
      <Link onClick={() => setAnswers(answers)}>Use my answers again</Link>.
    </MessageStrip>
  );
}

function GuidedNavigation({
  phone,
  hasPriority,
}: {
  phone: boolean;
  hasPriority: boolean;
}) {
  const Navigation = phone ? Select : Tabs;
  const tabs = guidedTabs(hasPriority);
  const sectionOptions = tabs.map(({ id, text }) => ({
    value: id,
    label: text,
  }));
  const [activeSection, setActiveSection] = useGuidedActiveSection(hasPriority);
  const goToSection = (id: string) => {
    setActiveSection(id);
    scrollToElement(id, { block: 'start', focus: true });
  };

  return (
    <nav className="guided-tabs" aria-label="Configuration sections">
      <Navigation
        accessibleName="Configuration section"
        value={activeSection}
        options={sectionOptions}
        onChange={goToSection}
      />
    </nav>
  );
}

export default function SimpleMode() {
  const answers = useAtomValue(guidedAnswersAtom);
  const compact = useMediaQuery('(max-width: 960px)');
  const phone = useMediaQuery('(max-width: 600px)');
  const snapshot = useAtomValue(configSnapshotAtom);
  const scenario = useAtomValue(selectedScenarioAtom);
  const hasPreview = useAtomValue(hasNetworkPreviewAtom);
  const reset = useSetAtom(resetWithHistoryAtom);
  useDocumentTitle('Size Your Kyma Cluster');
  const hasPriority = answers?.sizing === 'apps';

  return (
    <FloorplanFrame>
      <DynamicPage className="guided-page" hidePinButton>
        <div className="guided-strip">
          {answers && (
            <GuidedNavigation phone={phone} hasPriority={hasPriority} />
          )}
          <ExportButtons
            compact={phone}
            resetDisabled={
              isDefaultSnapshot(snapshot) &&
              scenario === 'estimated' &&
              !hasPreview
            }
            onReset={() => reset('reset')}
          />
        </div>
        <div className="guided-layout">
          <div className="guided-main">
            <LinkProblemStrip />
            {answers ? (
              <>
                <AnswerFeedback answers={answers} />
                {compact && <CompactEstimate answers={answers} />}
                <GuidedForm answers={answers} />
                <Provisioning guided />
              </>
            ) : (
              <GuidedStart />
            )}
          </div>
          {!compact && answers && (
            <aside className="guided-aside">
              <GuidedEstimate answers={answers} />
            </aside>
          )}
          {answers && <LegalDisclaimer />}
        </div>
      </DynamicPage>
    </FloorplanFrame>
  );
}
