import { useCallback, useState } from 'react';
import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import {
  DynamicPage,
  Bar,
  Button,
  Dialog,
  DynamicPageTitle,
  Link,
  MessageStrip,
  Wizard,
  WizardStep,
} from '@ui5/webcomponents-react';
import FloorplanFrame from '../../components/PageLayout/FloorplanFrame';
import {
  LinkProblemStrip,
  usePageTitle,
} from '../../components/PageLayout/PageTitle';
import { historyPushAtom, modeAtom } from '../../state/modeState';
import Snackbar from '../../components/common/Snackbar';
import useMediaQuery from '../../components/common/useMediaQuery';
import { useDocumentTitle } from '../../utils/documentTitle';
import { scrollPageToTop } from '../../utils/pageScroller';
import useGuidedFigures from './guidedFigures';
import GuidedEstimate from './GuidedEstimate';
import useGuidedFooter from './GuidedFooter';
import GuidedResult from './GuidedResult';
import { ExamplePreview, StartingPointStep } from './GuidedStart';
import { STEPS } from './GuidedSteps';
import { STEP } from './guidedRecap';
import {
  GuidedAnswers,
  guidedAnswersAtom,
  guidedInSyncAtom,
  guidedViewAtom,
  startingAnswers,
} from './guidedState';
import './SimpleMode.css';

// Said when the configuration was changed elsewhere, e.g. fine-tuned in
// Advanced: the answers no longer describe it.
function DriftBanner({ answers }: { answers: GuidedAnswers }) {
  const setAnswers = useSetAtom(guidedAnswersAtom);
  const setMode = useSetAtom(modeAtom);
  const inSync = useAtomValue(guidedInSyncAtom);
  if (inSync) return null;

  return (
    <MessageStrip className="guided-drift" design="Critical" hideCloseButton>
      This estimate was changed in Advanced, so the answers below no longer
      describe it.{' '}
      <Link onClick={() => setAnswers(answers)}>Use my answers again</Link>
      {' or '}
      <Link onClick={() => setMode('advanced')}>continue in Advanced</Link>.
    </MessageStrip>
  );
}

// The questions as the steps of a wizard. Steps after the first wait for a
// starting point; all of them are answered in place, with the estimate beside.
function Steps({
  answers,
  selected,
  compact,
  onSelect,
}: {
  answers: GuidedAnswers | null;
  selected: number;
  // One step at a time, for narrow screens.
  compact: boolean;
  onSelect: (step: number) => void;
}) {
  const pushHistory = useSetAtom(historyPushAtom);
  const setAnswers = useSetAtom(guidedAnswersAtom);
  const setView = useSetAtom(guidedViewAtom);
  const answer = (changes: Partial<GuidedAnswers>) =>
    answers && setAnswers({ ...answers, ...changes });

  return (
    <Wizard
      className="guided-wizard"
      accessibleName="Cluster questions"
      contentLayout={compact ? 'SingleStep' : 'MultipleSteps'}
      onStepChange={(event) => {
        const index = Number(
          (event.detail.step as HTMLElement).dataset.index ?? 0,
        );
        onSelect(index);
      }}
    >
      <WizardStep
        data-index={STEP.start}
        titleText="Starting Point"
        selected={selected === STEP.start}
      >
        <StartingPointStep
          origin={answers?.origin ?? null}
          onPick={(origin) => {
            if (answers) {
              setAnswers({ ...answers, origin });
              return;
            }
            // So Back returns to the start.
            pushHistory();
            setAnswers(startingAnswers(origin));
            setView('form');
            onSelect(STEP.apps);
          }}
        />
      </WizardStep>
      {STEPS.map(({ title, content: Content }, index) => (
        <WizardStep
          key={title}
          data-index={index + 1}
          titleText={title}
          disabled={!answers}
          selected={selected === index + 1}
        >
          {answers && <Content answers={answers} answer={answer} />}
        </WizardStep>
      ))}
    </Wizard>
  );
}

// A few questions about what someone runs, answered with a cluster and its
// price. The result is an ordinary configuration, so it opens in the other
// modes as it is.
export default function SimpleMode() {
  const [answers, setAnswers] = useAtom(guidedAnswersAtom);
  const pushHistory = useSetAtom(historyPushAtom);
  const [view, setView] = useAtom(guidedViewAtom);
  const [step, setStep] = useState<number>(STEP.start);

  const compact = useMediaQuery('(max-width: 960px)');
  const phone = useMediaQuery('(max-width: 600px)');
  const [estimateOpen, setEstimateOpen] = useState(false);
  // What Start Over cleared, to bring back with Undo.
  const [undo, setUndo] = useState<{
    answers: GuidedAnswers;
    view: typeof view;
    step: number;
  } | null>(null);
  const closeUndo = useCallback(() => setUndo(null), []);
  const startOver = () => {
    if (answers) setUndo({ answers, view, step });
    setAnswers(null);
    setView('form');
    setStep(STEP.start);
  };

  const { footer, toast } = useGuidedFooter({
    view,
    answers,
    compact,
    step,
    lastStep: STEPS.length,
    onStep: setStep,
    onShowEstimate: () => setEstimateOpen(true),
    onReview: () => {
      // So Back from the result returns to the form.
      pushHistory();
      setView('result');
      scrollPageToTop();
    },
    onEdit: () => setView('form'),
    onStartOver: startOver,
  });

  const resultView = view === 'result' && !!answers;
  useDocumentTitle(resultView ? 'Your Kyma Cluster' : 'Size Your Kyma Cluster');
  const { figures, compact: compactFigures } = useGuidedFigures(answers);
  const { header, snappedHeading, subHeader, actionsBar } = usePageTitle({
    title:
      view === 'result' && answers
        ? 'Your Kyma Cluster'
        : 'Size Your Kyma Cluster',
    figures,
    compactFigures,
    // On a phone the footer has no room for it.
    onReset: compact && answers ? startOver : undefined,
    resetLabel: 'Start Over',
  });

  const summary = view === 'result' && answers;

  return (
    <FloorplanFrame>
      <DynamicPage
        className="guided-page"
        hidePinButton
        showFooter={!!answers}
        titleArea={
          <DynamicPageTitle
            heading={header}
            subheading={subHeader}
            snappedHeading={snappedHeading}
            actionsBar={actionsBar}
          />
        }
        footerArea={footer}
      >
        <div
          className={`guided-layout${summary ? ' guided-layout--result' : ''}`}
        >
          <div className="guided-main">
            <LinkProblemStrip />
            {answers && <DriftBanner answers={answers} />}
            {summary ? (
              <GuidedResult
                answers={answers}
                onEdit={(target) => {
                  setStep(target);
                  setView('form');
                }}
              />
            ) : (
              <Steps
                answers={answers}
                selected={step}
                compact={compact}
                onSelect={setStep}
              />
            )}
          </div>
          {!compact && (
            <aside className="guided-aside">
              {answers ? (
                <GuidedEstimate answers={answers} showUnpriced={!summary} />
              ) : (
                <ExamplePreview />
              )}
            </aside>
          )}
        </div>
      </DynamicPage>
      {compact && answers && (
        <Dialog
          open={estimateOpen}
          stretch={phone}
          initialFocus="guided-estimate-close"
          headerText="Your Estimate"
          onClose={() => setEstimateOpen(false)}
          footer={
            <Bar
              design="Footer"
              endContent={
                <Button
                  id="guided-estimate-close"
                  design="Emphasized"
                  onClick={() => setEstimateOpen(false)}
                >
                  Close
                </Button>
              }
            />
          }
        >
          <GuidedEstimate answers={answers} showUnpriced embedded />
        </Dialog>
      )}
      {toast}
      {undo && (
        <Snackbar
          message="Answers cleared"
          actionText="Undo"
          onAction={() => {
            pushHistory();
            setAnswers(undo.answers);
            setView(undo.view);
            setStep(undo.step);
          }}
          onClose={closeUndo}
        />
      )}
    </FloorplanFrame>
  );
}
