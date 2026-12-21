import { CSSProperties } from 'react';
import { useAtomValue } from 'jotai';
import { Tag } from '@ui5/webcomponents-react/Tag';
import { applyConversionRateState } from '../../state/additionalConfig/applyConversionRateState';
import { networkPreviewAtom, policyCount } from '../../state/architecture';
import {
  formatCU,
  formatCurrency,
  formatPercent,
  plural,
} from '../../utils/format';
import { costCategoriesAtom } from '../../state/breakdown/costCategories';
import { costPrecisionAtom } from '../../state/displaySettings';
import { costLineCountAtom } from '../../state/breakdown/costLines';
import { NETWORK_IDENTITY } from '../../state/breakdown/kindIdentity';
import KindBadge from '../common/KindBadge';
import CostSankey from './CostSankey';
import './CostBar.css';

const INLINE_FLOW_MIN_LINES = 3;

function FreeServices() {
  const { waf, peering } = useAtomValue(networkPreviewAtom);
  if (!waf.enabled && !peering.enabled) return null;
  return (
    <ul className="free-services" aria-label="Free network services">
      {waf.enabled && (
        <li>
          <KindBadge {...NETWORK_IDENTITY.waf} size="small" />
          WAF · {policyCount(waf.count)}
          <Tag design="Positive" hideStateIcon>
            Free
          </Tag>
        </li>
      )}
      {peering.enabled && (
        <li>
          <KindBadge {...NETWORK_IDENTITY.peering} size="small" />
          {plural(peering.count, 'VPC peering')}
          <Tag design="Positive" hideStateIcon>
            Free
          </Tag>
        </li>
      )}
    </ul>
  );
}

export default function CostBar() {
  const categories = useAtomValue(costCategoriesAtom);
  const precision = useAtomValue(costPrecisionAtom);
  const showFlow = useAtomValue(costLineCountAtom) >= INLINE_FLOW_MIN_LINES;
  const rate = useAtomValue(applyConversionRateState);
  const total = categories.reduce((sum, { cu }) => sum + cu, 0);
  const share = (cu: number) => (total > 0 ? cu / total : 0);

  return (
    <section aria-label="Cost by category" className="summary-composition">
      {showFlow && <CostSankey detail="compact" dense />}
      {/* The chart describes the individual charges. Screen readers also
          need the category amounts and shares shown in its captions. */}
      <ul className={showFlow ? 'visually-hidden' : 'cost-split-lines'}>
        {categories.map(({ id, label, cu, color }) => (
          <li
            key={id}
            id={id}
            className={cu > 0 ? undefined : 'cost-split-row--empty'}
          >
            <span
              className="cost-split-dot"
              style={{ '--dot-color': color } as CSSProperties}
            />
            <span className="cost-split-name">
              {label}
              <span className="cost-split-caption">
                <span className="value">{formatCU(cu, precision)}</span>
              </span>
            </span>
            <span className="cost-split-amount">
              {formatCurrency(cu * rate, precision)}
            </span>
            <span className="cost-split-share">{formatPercent(share(cu))}</span>
          </li>
        ))}
      </ul>
      <FreeServices />
    </section>
  );
}
