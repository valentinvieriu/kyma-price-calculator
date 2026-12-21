import {
  PROVISIONING_PLANS,
  type ProvisioningTarget,
} from './provisioningPlans';

// SAP Help, Regions for the Kyma Environment. Group nearby locations so
// the map remains usable in Settings. Markers represent an area, never a site.
type Code = (typeof PROVISIONING_PLANS)[number]['regions'][number];
const areas = [
  {
    name: 'Central Europe',
    lon: 8.68,
    lat: 50.12,
    locations: {
      'eu-central-1': 'Frankfurt',
      'europe-west3': 'Frankfurt',
      germanywestcentral: 'Frankfurt',
      'eu-de-2': 'Frankfurt',
      'eu-de-1': 'Rot',
      'eu-south-1': 'Milan',
      switzerlandnorth: 'Zurich',
    },
  },
  {
    name: 'Western Europe',
    lon: -6.25,
    lat: 53.33,
    locations: {
      'eu-west-2': 'London',
      uksouth: 'London',
      northeurope: 'Ireland',
      westeurope: 'Netherlands',
      'europe-west4': 'Netherlands',
    },
  },
  {
    name: 'Canada',
    lon: -73.59,
    lat: 45.51,
    locations: {
      'ca-central-1': 'Montréal',
      canadacentral: 'Toronto',
    },
  },
  {
    name: 'US West',
    lon: -123.04,
    lat: 44.94,
    locations: {
      'us-west-2': 'Oregon',
      'us-west1': 'Oregon',
      westus2: 'Washington',
      'na-us-2': 'Colorado',
    },
  },
  {
    name: 'US Central',
    lon: -93.61,
    lat: 41.6,
    locations: {
      centralus: 'Iowa',
      'us-central1': 'Iowa',
    },
  },
  {
    name: 'US East',
    lon: -77.46,
    lat: 37.55,
    locations: {
      'us-east-1': 'Virginia',
      eastus: 'Virginia',
      'us-east4': 'Virginia',
      'na-us-1': 'Sterling',
    },
  },
  {
    name: 'South America',
    lon: -46.64,
    lat: -23.55,
    locations: {
      'sa-east-1': 'São Paulo',
      brazilsouth: 'São Paulo',
      'southamerica-east1': 'São Paulo',
    },
  },
  {
    name: 'Middle East',
    lon: 50.1,
    lat: 26.43,
    locations: {
      'me-central2': 'Dammam',
      'me-west1': 'Tel Aviv',
      'ap-ae-1': 'Dubai',
    },
  },
  {
    name: 'India',
    lon: 72.88,
    lat: 19.07,
    locations: {
      'ap-south-1': 'Mumbai',
      'asia-south1': 'Mumbai',
    },
  },
  {
    name: 'China',
    lon: 121.46,
    lat: 31.22,
    locations: {
      'cn-shanghai': 'Shanghai',
      chinanorth3: 'China North 3',
    },
  },
  {
    name: 'Japan and South Korea',
    lon: 139.69,
    lat: 35.69,
    locations: {
      'ap-northeast-1': 'Tokyo',
      japaneast: 'Tokyo',
      'asia-northeast1': 'Tokyo',
      'ap-jp-1': 'Tokyo',
      'asia-northeast2': 'Osaka',
      'ap-northeast-2': 'Seoul',
    },
  },
  {
    name: 'Southeast Asia',
    lon: 103.85,
    lat: 1.29,
    locations: {
      'ap-southeast-1': 'Singapore',
      southeastasia: 'Singapore',
      'asia-southeast1': 'Singapore',
    },
  },
  {
    name: 'Australia',
    lon: 151.21,
    lat: -33.87,
    locations: {
      'ap-southeast-2': 'Sydney',
      australiaeast: 'Sydney',
      'australia-southeast1': 'Sydney',
      'ap-au-1': 'Sydney',
    },
  },
] satisfies {
  name: string;
  lon: number;
  lat: number;
  locations: Partial<Record<Code, string>>;
}[];

export const providerNames: Record<ProvisioningTarget['plan'], string> = {
  aws: 'AWS',
  azure: 'Azure',
  gcp: 'Google Cloud',
  alicloud: 'Alibaba Cloud',
  'sap-converged-cloud': 'SAP Cloud Infrastructure',
};

export const cloudAreas = areas.map(({ locations, ...area }) => ({
  ...area,
  regions: Object.entries(locations).flatMap(([region, city]) => {
    const plan = PROVISIONING_PLANS.find((item) =>
      item.regions.some((code) => code === region),
    );
    return plan ? [{ plan: plan.value, region, city }] : [];
  }),
}));

export const areaOf = (region?: string) =>
  cloudAreas.find((area) =>
    area.regions.some((item) => item.region === region),
  );
