import { useEffect, useState } from 'react';
import { Input } from '@ui5/webcomponents-react/Input';
import { DynamicPage, Title } from '@ui5/webcomponents-react';
import Button from '../../../ui/actions/Button';
import Toast from '../../../ui/overlays/Toast';
import CopyLinkButton from '../../../components/PageLayout/CopyLinkButton';
import FloorplanFrame from '../../../components/PageLayout/FloorplanFrame';
import Section from '../../../components/common/Section';
import { copyText } from '../../../utils/clipboard';
import { useDocumentTitle } from '../../../utils/documentTitle';
import { formatNumber } from '../../../utils/format';
import scrollToElement from '../../../utils/scrollTo';
import { EXAMPLES, exampleById, ExplainExample } from './examples';
import { appUrl, exampleHash, exampleTexts, explainHash } from './links';
import type { PayloadTexts } from './links';
import LinkBuilder from './LinkBuilder';
import LinkPreview from './LinkPreview';
import ScenarioTable from './ScenarioTable';
import './ExamplesPage.css';

// What the builder holds, kept for the tab: opening a link and coming Back
// finds the edits where they were, and so does a reload.
interface BuilderState extends PayloadTexts {
  sourceId: string;
}

const STORAGE_KEY = 'kpc-explain-examples';

function fromExample(example: ExplainExample): BuilderState {
  return { sourceId: example.id, ...exampleTexts(example) };
}

function loadBuilder(): BuilderState {
  try {
    const saved: unknown = JSON.parse(
      sessionStorage.getItem(STORAGE_KEY) ?? 'null',
    );
    if (
      saved &&
      typeof saved === 'object' &&
      typeof (saved as BuilderState).usage === 'string' &&
      typeof (saved as BuilderState).config === 'string' &&
      typeof (saved as BuilderState).sourceId === 'string'
    ) {
      return saved as BuilderState;
    }
  } catch {
    // Storage unavailable or unreadable: start over.
  }
  return fromExample(EXAMPLES[0]);
}

// Links for 2,000 characters and more are cut by some mail and chat tools.
const LONG_LINK = 2000;

// The builder has its own draft. Only opening a link changes the hash.
export default function ExamplesPage() {
  useDocumentTitle('Explain Examples');
  const [builder, setBuilder] = useState(loadBuilder);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(builder));
    } catch {
      // Not kept; the builder still works.
    }
  }, [builder]);

  // Keep the edited payloads if the original example was renamed or removed.
  const source = exampleById(builder.sourceId);
  const hash = explainHash(builder);
  const url = appUrl(hash);

  // Navigation, so Back returns here.
  const open = (target: string) => {
    window.location.hash = target;
  };
  const copy = async (link: string) => {
    setToast(
      (await copyText(link))
        ? 'Link copied'
        : 'The browser did not allow copying the link',
    );
  };
  const load = (example: ExplainExample) => setBuilder(fromExample(example));

  return (
    <FloorplanFrame>
      <DynamicPage className="examples-page" hidePinButton>
        <div className="examples-layout">
          <div className="page-heading-row">
            <header className="page-heading">
              <Title level="H1" size="H4">
                Explain Examples
              </Title>
              <span className="page-heading-subline">
                Ready-made links into the Explain page, and a builder to change
                one and see the result.
              </span>
            </header>
            <CopyLinkButton />
          </div>

          <Section
            id="scenarios"
            title="Scenarios"
            description="Open shows the Explain page in this tab, and Back returns here. Edit loads the link into the builder."
          >
            <ScenarioTable
              onEdit={(example) => {
                load(example);
                scrollToElement('link-builder', {
                  block: 'start',
                  focus: true,
                });
              }}
              onCopy={(example) => void copy(appUrl(exampleHash(example)))}
              onOpen={(example) => open(exampleHash(example))}
            />
          </Section>

          <Section
            id="link-builder"
            title="Link Builder"
            description="Both payloads are JSON and optional. Explain's own parser checks them as you type; the quick controls rewrite the JSON."
            actions={
              <Button
                data-agent-hidden
                design="Transparent"
                accessibleName="Reset Link Builder"
                title="Load the chosen scenario again"
                disabled={!source}
                onClick={() => {
                  if (source) load(source);
                }}
              >
                Reset
              </Button>
            }
          >
            <LinkBuilder
              texts={builder}
              sourceId={source?.id ?? null}
              onChange={(texts) => setBuilder({ ...builder, ...texts })}
              onLoad={(id) => {
                const example = exampleById(id);
                if (example) load(example);
              }}
            />
          </Section>

          <Section
            id="result"
            title="Result"
            description={`The link, ${formatNumber(url.length)} characters long, and the Explain page it opens.${
              url.length >= LONG_LINK
                ? ` Over ${formatNumber(LONG_LINK)} characters, some mail and chat tools cut a link.`
                : ''
            }`}
            actions={
              <>
                <Button
                  data-agent-hidden
                  design="Transparent"
                  accessibleName="Copy Built Link"
                  onClick={() => void copy(url)}
                >
                  Copy Link
                </Button>
                <Button
                  data-agent-hidden
                  design="Transparent"
                  accessibleName="Open Built Link"
                  onClick={() => open(hash)}
                >
                  Open
                </Button>
              </>
            }
          >
            <Input
              data-agent-hidden
              className="examples-link"
              value={url}
              readonly
              accessibleName="Link"
            />
            <LinkPreview url={url} />
          </Section>
        </div>
      </DynamicPage>
      <Toast message={toast} onClose={() => setToast(null)} />
    </FloorplanFrame>
  );
}
