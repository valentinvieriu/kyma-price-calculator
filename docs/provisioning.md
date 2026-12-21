# Create a Kyma cluster from an estimate

**Provision This Cluster** starts collapsed in Guided and Advanced. Expand the heading when you need the JSON for a new Kyma runtime instance. In Advanced, choosing **Provisioning** in the navigation opens it directly. You can close the panel, edit the estimate and reopen it to see updated JSON with the same plan, region and cluster name. Changing the export fields leaves the estimate, price and shared link alone. Copying sends no request to SAP.

Start with **All Providers** if you only need a cost estimate. In Guided or Advanced, open **Settings → Cloud & Region** or use **Choose Provider and Region** in **Provision This Cluster**. The globe above the worker pools in Advanced opens the same settings. You need a specific location to generate JSON.

[Open the example JSON](./kyma.json) for AWS in `eu-central-1`. It uses three to twenty `mi.large` nodes and Kyma's default OpenID Connect (OIDC) settings. Match the plan, region and name to your subaccount before creating a cluster.

## SAP BTP cockpit

1. In your subaccount, choose **Enable Kyma** or **Create**. In **Basic Info**, choose a plan and region available to the subaccount. Set the cluster name.
2. In the estimator, filter by **Cloud Provider** if needed. Choose a map pin or **Map Area**. Select the row matching the provider and region code in the cockpit, then enter the same **Cluster Name**. Switching filters only changes the list. Reloading or opening a shared estimate starts with **All Providers**.
3. Review the preview and choose **Copy JSON**. Paste it in **Additional Parameters → JSON** and review the wizard summary before creating the cluster. See SAP's [Creating Kyma Instances](https://github.com/SAP-docs/btp-cloud-platform/blob/main/docs/50-administration-and-ops/creating-kyma-instances-09dd313.md#procedure).

The pool menu's **Copy Pool JSON** copies only that pool's object for the selected target. Use **Copy JSON** in the provisioning section for the whole cluster.

## Explore availability

**Availability For → This estimate** checks machines, three-zone placement, extra node disk, NFS shares and volume snapshots. A highlighted pin means at least one listed location matches. Open the list to check each region. You can select a location with a conflict without losing your settings. Choose **Use All Providers** to clear the location.

**Check Availability** in Storage focuses the map on one service. The prototype uses provider-level rules for [Cloud Manager NFS](https://help.sap.com/docs/btp/sap-business-technology-platform/cloud-manager-module) and volume snapshots. If a location lacks one of these services, it stays in the estimate and a warning accompanies the cluster JSON. The WAF view illustrates a planned AWS-first rollout. It makes no claim of live availability.

The [map](../src/state/nodes/cloudRegions.ts) groups the estimator's 47 plan and region pairs. Confirm current [Kyma regions](https://help.sap.com/docs/btp/sap-business-technology-platform/regions-for-kyma-environment) and your subaccount's entitlements in the cockpit. The catalog does not include Azure `eastus2` or Google Cloud `asia-south2`. Approximate area markers use rounded city coordinates from [GeoNames](https://www.geonames.org/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The offline land outline is simplified from public-domain Natural Earth data via [world-atlas](https://github.com/topojson/world-atlas).

## Sign-in

The full JSON includes [SAP's default OIDC configuration](https://help.sap.com/docs/btp/sap-business-technology-platform/provisioning-and-update-parameters-in-kyma-environment#openid-connect-oidc) once at the cluster root. The `oidc.list` entry contains the public client ID, the issuer `https://kyma.accounts.ondemand.com` and the default claim and signing settings. It requires no client secret. If your organization uses a [custom identity provider](https://help.sap.com/docs/btp/sap-business-technology-platform/custom-openid-connect-configuration), replace the list with your approved settings before creation.

## SAP BTP CLI

Save the preview as `kyma.json`. Pass its path as [`--parameters` to the environment creation command](https://help.sap.com/docs/BTP/btp-cli_command-documentation_btp-cli/btp-create-accounts-environment-instance?locale=en-US&state=PRODUCTION&version=Cloud). The subaccount, instance display name and plan are separate CLI arguments. The JSON `name` is the cluster name.

The following shell example creates a billable instance. Set `SUBACCOUNT_ID` and `PLAN` for the target subaccount and the plan selected in the estimator before running it.

```sh
btp create accounts/environment-instance \
  --subaccount "${SUBACCOUNT_ID}" --display-name my-kyma-instance \
  --environment kyma --service kymaruntime --plan "${PLAN}" \
  --parameters "$PWD/kyma.json"
```

## How the estimator maps the configuration

The [generator](../src/state/nodes/poolParameters.ts) reads the ordered node pools. It uses the [plan and region catalog](../src/state/nodes/provisioningPlans.ts) based on SAP's [provisioning parameters](https://help.sap.com/docs/btp/sap-business-technology-platform/provisioning-and-update-parameters-in-kyma-environment) and [available plans](https://github.com/SAP-docs/btp-cloud-platform/blob/main/docs/50-administration-and-ops/available-plans-in-the-kyma-environment-befe01d.md).

| Plan                  | General Purpose          | Compute Optimized                                                   | Memory Intensive         |
| --------------------- | ------------------------ | ------------------------------------------------------------------- | ------------------------ |
| `aws`                 | `mi.*`                   | `c7i.*`                                                             | `ri.*` in listed regions |
| `azure`               | `Standard_D…s`           | `Standard_F…s_v2`                                                   | —                        |
| `gcp`                 | `n2-standard-*`          | `c2d-highcpu-*` in listed regions, up to 32 vCPU for matching sizes | —                        |
| `alicloud`            | `ecs.g9i.*`              | —                                                                   | —                        |
| `sap-converged-cloud` | `g_c…_m…` except 48 vCPU | —                                                                   | —                        |

- The base pool's general-purpose `machineType`, `autoScalerMin` and `autoScalerMax` go at the root. Equal limits preserve a fixed size. Load, pricing and scenario choices have no provisioning fields.
- Kyma manages the base pool's zones. The root omits `haZones`. Additional pools appear in order under `additionalWorkerNodePools` as `worker-1`, `worker-2` and so on. Each pool's **Availability Zones** selection supplies its own `haZones` boolean. **1 Zone** sets `false` with a minimum of zero or more and maximum of at least one. **3 Zones (HA)** sets `true` with a minimum of at least three. Counts are totals across the pool. Raising a count leaves the selection unchanged.
- Review [availability zones](https://help.sap.com/docs/btp/sap-business-technology-platform/availability-zones-in-kyma-environment) before creation. Changing a provisioned pool's placement requires recreating it. Older estimates with an ambiguous placement require a choice before copying JSON. The AWS C7i family in Milan requires **1 Zone**. Switching there with three zones selected preserves the estimate and blocks copying. For SAP Cloud Infrastructure, verify support for three zones in the cockpit before creating the cluster.
- `additionalVolumeSizeGi` is the requested extra disk per node in whole GiB from 0 to 100. The generator omits zero. Alibaba Cloud and Azure China North 3 support only zero. Switching to either target preserves your estimate and blocks copying until you remove extra disk or change the target.
- **Higher Resilience** keeps three small base nodes for Kyma and adds a General Purpose worker pool with `haZones: true` and at least three nodes. On supported targets this spreads the pool across [availability zones in one region](https://help.sap.com/docs/btp/sap-business-technology-platform/availability-zones-in-kyma-environment). Configure workload placement, replica counts, autoscaling policies and data replication separately. The JSON describes infrastructure only.
- **Lower Cost** uses the base pool for apps. The Guided **SAP BTP Operator Only** choice sets `modules.list` to `[{"name":"btp-operator"}]` while the answers match the estimate. Otherwise the broker supplies its default modules. Advanced links carry the priced configuration only.
- Set up application volumes, NFS, snapshots and Redis separately. SAP BTP supplies the defaults for administrators and networking. The JSON includes no application names, credentials or billing data.

The generator blocks incompatible combinations instead of substituting a machine or dropping a pool. The cockpit is the final check for entitlements, regional capacity and current plan restrictions. Use this JSON only for creation. Reusing an array of generated pool names in an update could replace existing pools.

### Comparing processors

The **Machine** picker follows SAP’s [Machine Type tables](https://help.sap.com/docs/btp/sap-business-technology-platform/provisioning-and-update-parameters-in-kyma-environment#machine-type). The mandatory base pool uses General Purpose machines. On AWS, for example, `mi.16xlarge` offers 64 vCPU and 256 GiB RAM. SAP lists C7i and the higher-memory R8i machines under [additional worker pools](https://help.sap.com/docs/btp/sap-business-technology-platform/provisioning-and-update-parameters-in-kyma-environment#loioe2e13bfaa2f54a4fb179f0f1f840353a__mts_in_additional_wnp). Availability depends on plan and region.

The [static machine catalog](../src/state/nodes/machineCatalog.json) contains the intersection of SAP's tables and the sizes priced in [config.json](../src/config.json). For instance, SAP lists 6 and 12 vCPU on SAP Cloud Infrastructure and 56 vCPU on Google C2D. Those sizes have no matching price entry. Each series records its architecture, processor details when available, source, applicable regional restrictions and Kyma names by vCPU count. Update this data when the source tables change. Rates stay in the pricing configuration.

The picker and the JSON generator use the same lookup. **About Machine** shows the underlying instance where documented. For example, AWS currently maps `mi.2xlarge` to `m7i.2xlarge`. SAP can change that mapping during maintenance. The JSON retains the Kyma name. Changing provider or region preserves the estimate and filters new choices. A selected size with no match stays visible as **Estimate only** and prevents cluster export until you switch back or choose a compatible size.

| Provider                 | General Purpose                                                                                                                                                                         | Compute Optimized                                                                                                                      | Memory Intensive                                                     |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| AWS                      | [M7i](https://docs.aws.amazon.com/ec2/latest/instancetypes/gp.html) · Intel Xeon Sapphire Rapids                                                                                        | [C7i](https://docs.aws.amazon.com/ec2/latest/instancetypes/co.html) · Intel Xeon Sapphire Rapids                                       | [R8i](https://aws.amazon.com/ec2/instance-types/r8i/) · Intel Xeon 6 |
| Microsoft Azure          | [Dsv5](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/general-purpose/dsv5-series) · Intel Xeon, several generations                                                    | [Fsv2](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/compute-optimized/fsv2-series) · Intel Xeon, several generations | —                                                                    |
| Google Cloud             | [N2](https://docs.cloud.google.com/compute/docs/general-purpose-machines#n2_series) · Intel Xeon Cascade Lake or Ice Lake                                                               | [C2D](https://docs.cloud.google.com/compute/docs/compute-optimized-machines) · AMD EPYC Milan                                          | —                                                                    |
| Alibaba Cloud            | [g9i](https://www.alibabacloud.com/help/en/ecs/user-guide/general-purpose-instance-families) · Intel Xeon 6                                                                             | —                                                                                                                                      | —                                                                    |
| SAP Cloud Infrastructure | SAP lists [AMD64 support for Kyma](https://help.sap.com/doc/d54d7fda4cf045ffb51baf1ac553b893/Cloud/en-US/SAP_Cloud_Platform_1.pdf#page=12). The machine table gives no processor model. | —                                                                                                                                      | —                                                                    |

The processor model depends on the series. Microsoft lists several possible Intel Xeon Platinum models for each of the Azure series. [Google Cloud CPU platforms](https://docs.cloud.google.com/compute/docs/cpu-platforms) lists Intel Xeon Gold 6268CL or Platinum 8373C for N2 and AMD EPYC 7B13 for C2D. These are documented possibilities. The estimator cannot inspect the exact host assigned to a cluster.

For example, AWS lists four cores with two threads each for both `c7i.2xlarge` and `m7i.2xlarge`. Both have eight vCPUs. Their 16 and 32 GiB of RAM respectively give 2 and 4 GiB per vCPU. The picker’s bars compare this ratio. The Compute Optimized label alone cannot establish that a CPU is newer or faster. Benchmark the workload to compare throughput and latency. The [pricing tracker](pricing-discrepancies.md#d04--compute-optimized-2-vcpu-pricing) records open questions about the estimated rates.

### How much extra disk to request

Subtract the machine's included disk from the total you want **per node**. For example, an AWS `mi.large` includes 80 GiB. To reach 128 GiB per node, enter **48 GiB** in **Extra Disk**. The JSON contains `"additionalVolumeSizeGi": 48`. Leave **Extra Disk** at zero if the included disk is enough.

The included size depends on both vCPU and RAM. Changing the machine keeps **Extra Disk** unchanged and recalculates the total. These [AWS machines for additional pools](https://help.sap.com/docs/btp/sap-business-technology-platform/provisioning-and-update-parameters-in-kyma-environment#loioe2e13bfaa2f54a4fb179f0f1f840353a__mts_in_additional_wnp) all have 16 vCPU.

| Machine type                      | Included per node | Total with 48 GiB extra |
| --------------------------------- | ----------------: | ----------------------: |
| General Purpose (`mi.4xlarge`)    |            94 GiB |                 142 GiB |
| Compute Optimized (`c7i.4xlarge`) |            94 GiB |                 142 GiB |
| Memory Intensive (`ri.4xlarge`)   |           158 GiB |                 206 GiB |

The [32 GB reserved for cluster operations](https://help.sap.com/docs/btp/sap-business-technology-platform/service-plans-and-metering-for-kyma-runtime) is separate. Neither that allocation nor the [estimator's rounding for pricing](./pricing-explained.md#extra-node-disk-why-its-different) changes the amount sent to SAP.

The **+** button steps through 0, 32, 64, 96 and 100 GiB. You can also type any whole number in range. For example, 100 GiB extra on an `mi.large` gives 180 GiB per node. The JSON sends `"additionalVolumeSizeGi": 100` even though the estimate counts four 32 GiB blocks per node.

### Machine catalog note

For the 16-vCPU AWS memory-intensive size, SAP Help lists `ri.4xlarge` with 132 GB. The [broker's provider fixture](https://github.com/kyma-project/kyma-environment-broker/blob/main/cmd/broker/testdata/providers.yaml) and [AWS R8i specifications](https://aws.amazon.com/ec2/instance-types/r8i/) agree on 128 GiB for the underlying size. The estimator maps its 128 GiB option to `ri.4xlarge`. This mapping does not resolve the [pricing question](./pricing-discrepancies.md#d05--memory-intensive-pricing-and-availability).
