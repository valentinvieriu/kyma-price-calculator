import { Link } from '@ui5/webcomponents-react/Link';
import config from '../../config.json';

export type DocumentationKey = keyof typeof config.documentationUrls;

type Props = { children: string } & (
  | { docKey: DocumentationKey }
  | { href: string }
);

export default function HelpLink(props: Props) {
  return (
    <Link
      href={
        'href' in props ? props.href : config.documentationUrls[props.docKey]
      }
      target="_blank"
      endIcon="action"
      wrappingType="Normal"
      data-agent-hidden
    >
      {props.children}
    </Link>
  );
}
