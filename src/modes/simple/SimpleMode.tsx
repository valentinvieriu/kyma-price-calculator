import LegalDisclaimer from '../../components/PageLayout/LegalDisclaimer';
import { useAtomValue, useSetAtom } from 'jotai';
import { DynamicPage, Title, MessageStrip } from '@ui5/webcomponents-react';
import Link from '../../ui/actions/Link';
import useAnnounceTotal from '../../components/common/useAnnounceTotal';
import CopyLinkButton from '../../components/PageLayout/CopyLinkButton';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import { LinkProblemStrip } from '../../components/PageLayout/PageTitle';
import useMediaQuery from '../../components/common/useMediaQuery';
import { useDocumentTitle } from '../../utils/documentTitle';
import GuidedEstimate, { CompactEstimate } from './GuidedEstimate';
import Provisioning from '../../components/common/Provisioning';
import { ExamplePreview, GuidedStart } from './GuidedStart';
import GuidedForm from './GuidedForm';
import {
  type GuidedAnswers,
  guidedAnswersAtom,
  guidedInSyncAtom,
} from './guidedState';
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

export default function SimpleMode() {
  const answers = useAtomValue(guidedAnswersAtom);
  const compact = useMediaQuery('(max-width: 960px)');
  const title = 'Size Your Kyma Cluster';
  useDocumentTitle(title);

  return (
    <FloorplanFrame>
      <DynamicPage hidePinButton>
        <div className="guided-layout">
          <div className="page-heading-row">
            <Title level="H1" size="H4" wrappingType="Normal">
              {title}
            </Title>
            {answers && <CopyLinkButton />}
          </div>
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
          {!compact && (
            <aside className="guided-aside">
              {answers ? (
                <GuidedEstimate answers={answers} />
              ) : (
                <ExamplePreview />
              )}
            </aside>
          )}
          {answers && <LegalDisclaimer />}
        </div>
      </DynamicPage>
    </FloorplanFrame>
  );
}
