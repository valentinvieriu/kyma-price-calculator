import { Link } from '@ui5/webcomponents-react/Link';
import config from '../../config.json';

export type DocumentationKey = keyof typeof config.documentationUrls;

interface Props {
  docKey: DocumentationKey;
  children: string;
}

export default function HelpLink({ docKey, children }: Props) {
  return (
    <Link
      href={config.documentationUrls[docKey]}
      target="_blank"
      endIcon="action"
      wrappingType="Normal"
      data-agent-hidden
    >
      {children}
    </Link>
  );
}
