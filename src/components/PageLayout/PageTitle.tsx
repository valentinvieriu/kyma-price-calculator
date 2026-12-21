import { useAtom, useAtomValue } from 'jotai';
import { MessageStrip } from '@ui5/webcomponents-react';
import {
  linkProblemAtom,
  linkProblemDetailsAtom,
  modeAtom,
} from '../../state/modeState';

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
      {mode === 'simple' && details.length
        ? details.join(' ')
        : (problemSentence(details) ?? (
            <>
              This link could not be read, so the calculator opened with its
              default cluster.
              {details.length > 0 && (
                <ul>
                  {details.map((detail) => (
                    <li key={detail}>{detail}</li>
                  ))}
                </ul>
              )}
            </>
          ))}
    </MessageStrip>
  );
}
