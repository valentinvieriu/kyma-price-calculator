import config from '../../config.json';
import Link from '../../ui/actions/Link';

export type DocumentationKey = keyof typeof config.documentationUrls;

interface Props {
  docKey: DocumentationKey;
  children: string;
}

export default function HelpLink({ docKey, children }: Props) {
  return <Link href={config.documentationUrls[docKey]}>{children}</Link>;
}
