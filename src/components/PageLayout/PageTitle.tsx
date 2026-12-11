import { ReactNode, useState } from 'react';
import { useAtom, useAtomValue } from 'jotai';
import { copyText } from '../../utils/clipboard';
import {
  MessageStrip,
  ObjectPageTitle,
  Text,
  Title,
  Toast,
  Toolbar,
  ToolbarButton,
  ToolbarItem,
} from '@ui5/webcomponents-react';
import type { ObjectPageTitlePropTypes } from '@ui5/webcomponents-react';
import { MODE_INFO } from '../../modes/modes';
import {
  linkProblemAtom,
  linkProblemDetailsAtom,
  modeAtom,
} from '../../state/modeState';
import useMediaQuery from '../common/useMediaQuery';
import ModeSwitch, { ModeSelect } from './ModeSwitch';

// One title for every mode: heading, subtitle, and the toolbar of global
// actions (mode switch where the mode allows it, the mode's own actions,
// Reset, and Share last as an icon). Floorplans take it in pieces, because
// `ObjectPage` and `DynamicPage` clone their title element and inject props
// into it, so it cannot hide behind a component of its own:
//
//   const { header, subHeader, actionsBar } = usePageTitle({ title, ... });
//   <DynamicPageTitle header={header} subHeader={subHeader}
//                     actionsBar={actionsBar} />
//
// `ObjectPageTitleBar` below is that for the object page (pass further
// `ObjectPageTitle` props straight through).
export interface PageTitleOptions {
  title: string;
  // The page's key figures in one line (e.g. the monthly total), shown under
  // the heading in both the expanded and the snapped title, and announced
  // when they change. Floorplans in this app have no header band of their
  // own, so this is where the price stays in view.
  figures?: ReactNode;
  // The same in a few words for phones (the total alone), so the title stays
  // one fixed height there. Falls back to `figures`.
  compactFigures?: ReactNode;
  subtitle?: string;
  // Quiet links next to the subtitle, e.g. to the documentation.
  links?: ReactNode;
  // `ToolbarButton`s of this mode, shown before Reset and Share.
  actions?: ReactNode;
  // Shows Reset when the mode has something to reset.
  onReset?: () => void;
  // Reset stays in place when there is nothing to reset, so the buttons next
  // to it do not move when the configuration changes.
  resetDisabled?: boolean;
  // What the reset button says, when "Reset" would mislead.
  resetLabel?: string;
  // Shows the mode switch. Defaults to what the mode allows.
  modeSwitch?: boolean;
  // Extra class on the toolbar.
  toolbarClassName?: string;
}

// What a link that could not be read says, in one sentence when it is clear
// what went wrong.
export function problemSentence(details: string[]) {
  if (details.length !== 1) return null;
  if (details[0].startsWith('The answers')) {
    return 'The answers in this link could not be read, so Guided starts from the beginning.';
  }
  if (details[0].startsWith('The configuration')) {
    return 'The configuration in this link could not be read, so the calculator opened with its default cluster.';
  }
  return null;
}

// The strip a mode other than Explain shows when its link could not be read.
// Explain shows its own page for that.
export function LinkProblemStrip({ className }: { className?: string }) {
  const mode = useAtomValue(modeAtom);
  const [linkProblem, setLinkProblem] = useAtom(linkProblemAtom);
  const details = useAtomValue(linkProblemDetailsAtom);
  if (!linkProblem || mode === 'explain') return null;

  return (
    <MessageStrip
      className={className}
      design="Critical"
      onClose={() => setLinkProblem(null)}
    >
      {problemSentence(details) ?? (
        <>
          This link could not be read, so the calculator opened with its default
          cluster.
          {details.length > 0 && (
            <ul>
              {details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          )}
        </>
      )}
    </MessageStrip>
  );
}

export function usePageTitle({
  title,
  figures,
  compactFigures,
  subtitle,
  links,
  actions,
  onReset,
  resetDisabled,
  resetLabel = 'Reset',
  modeSwitch,
  toolbarClassName,
}: PageTitleOptions) {
  const mode = useAtomValue(modeAtom);
  const linkProblem = useAtomValue(linkProblemAtom);
  const [toast, setToast] = useState<string | null>(null);

  const copyLink = async () => {
    setToast(
      (await copyText(window.location.href))
        ? 'Link copied'
        : 'Copy the link from the address bar to share this page',
    );
  };

  // An explanation of a link that could not be read has nothing to share.
  const canCopy = !(mode === 'explain' && linkProblem);

  // On a phone the segmented button would not fit, so the switch becomes a
  // select in the same toolbar, as Fiori does.
  const phone = useMediaQuery('(max-width: 600px)');

  // The heading always wraps rather than being cut off. On phones it is set
  // smaller (FloorplanFrame.css), but beside the select and Copy Link even a
  // short heading may take two lines; the frame measures the title, so what
  // sticks below it follows its real height.
  const headingProps = {
    level: 'H1' as const,
    size: 'H3' as const,
    wrappingType: 'Normal' as const,
  };

  const header = (
    <>
      <Title {...headingProps}>{title}</Title>
      <Toast open={toast !== null} onClose={() => setToast(null)}>
        {toast}
      </Toast>
    </>
  );

  const showSwitch = modeSwitch ?? MODE_INFO[mode].switchable;

  const shownFigures = phone ? (compactFigures ?? figures) : figures;
  const subHeader =
    shownFigures || subtitle || links ? (
      <div className="page-title-subline">
        {shownFigures && (
          <span className="page-title-figures" aria-live="polite">
            {shownFigures}
          </span>
        )}
        {subtitle && <Text className="page-title-subtitle">{subtitle}</Text>}
        {links}
      </div>
    ) : undefined;

  // The toolbar moves what does not fit into its overflow menu. The mode
  // switch comes after the mode's own actions and Reset, so it keeps its place
  // across modes and Reset never lands under the pointer after switching.
  const actionsBar = (
    <Toolbar
      className={toolbarClassName}
      accessibleName="Page actions"
      design="Transparent"
    >
      {actions}
      {onReset && (
        <ToolbarButton
          icon="reset"
          design="Transparent"
          text={resetLabel}
          disabled={resetDisabled}
          onClick={onReset}
        />
      )}
      {showSwitch &&
        (phone ? (
          <ModeSelect />
        ) : (
          <ToolbarItem overflowPriority="NeverOverflow">
            <ModeSwitch />
          </ToolbarItem>
        ))}
      {canCopy && (
        <ToolbarButton
          icon="action"
          design="Transparent"
          // On phones it joins the overflow menu (with its text there), so
          // the heading keeps room for whole words beside the mode select.
          text={phone ? 'Copy Link' : undefined}
          accessibleName="Copy Link"
          overflowPriority={phone ? 'AlwaysOverflow' : 'NeverOverflow'}
          tooltip="Copy Link"
          onClick={copyLink}
        />
      )}
    </Toolbar>
  );

  // A title that snaps shows `snappedHeading` instead of `heading`, so the
  // same heading is offered for that slot too.
  const snappedHeading = <Title {...headingProps}>{title}</Title>;

  return { header, snappedHeading, subHeader, actionsBar };
}

// The title of an object page. Further `ObjectPageTitle` props (snapped
// content and so on) are passed through, which `ObjectPage` relies on.
export function ObjectPageTitleBar({
  title,
  figures,
  compactFigures,
  subtitle,
  links,
  actions,
  onReset,
  resetDisabled,
  resetLabel,
  modeSwitch,
  toolbarClassName,
  ...rest
}: PageTitleOptions & ObjectPageTitlePropTypes) {
  const parts = usePageTitle({
    title,
    figures,
    compactFigures,
    subtitle,
    links,
    actions,
    onReset,
    resetDisabled,
    resetLabel,
    modeSwitch,
    toolbarClassName,
  });
  // The object page snaps its title on its own; it has no snapped heading.
  const { snappedHeading: _snapped, ...own } = parts;
  return <ObjectPageTitle {...own} {...rest} />;
}
