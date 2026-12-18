import NodePoolsSection from './NodePoolsSection';
import StorageSection from './StorageSection';
import ServicesSection from './ServicesSection';
import BillingSection from './BillingSection';
import ProvisionSection from './ProvisionSection';

export default function Configurator() {
  return (
    <>
      <NodePoolsSection />
      <StorageSection />
      <ServicesSection />
      <BillingSection />
      <ProvisionSection />
    </>
  );
}
