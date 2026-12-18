import NodePoolsSection from './NodePoolsSection';
import StorageSection from './StorageSection';
import ServicesSection from './ServicesSection';
import ProvisionSection from './ProvisionSection';

export default function Configurator() {
  return (
    <>
      <NodePoolsSection />
      <StorageSection />
      <ServicesSection />
      <ProvisionSection />
    </>
  );
}
