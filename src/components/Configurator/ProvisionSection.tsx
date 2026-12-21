import { ANCHORS } from '../anchors';
import Provisioning from '../common/Provisioning';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function ProvisionSection({ open, onOpenChange }: Props) {
  return (
    <section
      id={ANCHORS.provision}
      className="section"
      tabIndex={-1}
      aria-label="Provisioning"
    >
      <Provisioning open={open} onOpenChange={onOpenChange} />
    </section>
  );
}
