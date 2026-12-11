import NodePoolsSection from './NodePoolsSection';
import ClusterSection from './ClusterSection';
import StorageSection from './StorageSection';
import ServicesSection from './ServicesSection';
import BillingSection from './BillingSection';
import ProvisionSection from './ProvisionSection';

export default function Configurator() {
  return (
    <>
      <NodePoolsSection />
      <ClusterSection />
      <StorageSection />
      <ServicesSection />
      <BillingSection />
      <ProvisionSection />
    </>
  );
}
