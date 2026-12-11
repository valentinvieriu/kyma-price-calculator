import { describe, expect, test } from 'vite-plus/test';
import { GUIDED_LIMITS } from './guidedState';
import { parseCloudFoundryApps, parseMemoryMb, serviceId } from './importApps';

describe('parseMemoryMb', () => {
  test('reads the units Cloud Foundry accepts', () => {
    expect(parseMemoryMb('512M')).toBe(512);
    expect(parseMemoryMb('1G')).toBe(1024);
    expect(parseMemoryMb('1024MB')).toBe(1024);
    expect(parseMemoryMb('2 GB')).toBe(2048);
    expect(parseMemoryMb('1.5g')).toBe(1536);
    expect(parseMemoryMb('lots')).toBeNull();
  });
});

describe('manifest.yml', () => {
  const manifest = `---
applications:
- name: storefront
  instances: 3
  memory: 1G
  routes:
  - route: shop.example.com
  env:
    instances: 99
- name: "orders-api"   # the important one
  memory: 700M
- memory: 2048MB
  name: batch
  instances: 2
`;

  test('reads name, instances and memory', () => {
    const { apps, warnings } = parseCloudFoundryApps(manifest);

    expect(warnings).toEqual([]);
    expect(apps).toEqual([
      { name: 'storefront', instances: 3, memoryMb: 1024 },
      // 700 MB rounds up to the next size offered; one instance by default.
      { name: 'orders-api', instances: 1, memoryMb: 1024 },
      { name: 'batch', instances: 2, memoryMb: 2048 },
    ]);
  });

  test('defaults the memory to 1 GiB', () => {
    const { apps } = parseCloudFoundryApps('applications:\n  - name: tiny\n');

    expect(apps).toEqual([{ name: 'tiny', instances: 1, memoryMb: 1024 }]);
  });

  test('ignores keys after the list', () => {
    const { apps } = parseCloudFoundryApps(
      'applications:\n- name: a\n  memory: 512M\nservices:\n- name: db\n',
    );

    expect(apps.map(({ name }) => name)).toEqual(['a']);
  });
});

describe('cf apps', () => {
  test('version 6 table', () => {
    const { apps, warnings } =
      parseCloudFoundryApps(`Getting apps in org o / space s as me...
OK

name      requested state   instances   memory   disk   urls
web       started           2/2         1G       1G     web.example.com
api       started           3/3         512M     1G     api.example.com
old-job   stopped           0/2         2G       1G
`);

    expect(warnings).toEqual([]);
    expect(apps).toEqual([
      { name: 'web', instances: 2, memoryMb: 1024 },
      { name: 'api', instances: 3, memoryMb: 512 },
      // Stopped: the count it should run with is the one after the slash.
      { name: 'old-job', instances: 2, memoryMb: 2048 },
    ]);
  });

  test('version 7 and 8 table gives one application per process', () => {
    const { apps, warnings } =
      parseCloudFoundryApps(`name   requested state   processes           routes
web    started           web:2/2, worker:1/1   web.cfapps.example.com
cron   started           web:1/1               cron.example.com
`);

    expect(apps).toEqual([
      { name: 'web', instances: 2, memoryMb: 1024, memoryGuessed: true },
      { name: 'web-worker', instances: 1, memoryMb: 1024, memoryGuessed: true },
      { name: 'cron', instances: 1, memoryMb: 1024, memoryGuessed: true },
    ]);
    expect(warnings.join(' ')).toContain("doesn't show memory");
  });
});

describe('limits and garbage', () => {
  test('garbage gives no applications and says so', () => {
    const { apps, warnings } = parseCloudFoundryApps('hello\nworld: 1');

    expect(apps).toEqual([]);
    expect(warnings).toHaveLength(1);
    expect(parseCloudFoundryApps('').apps).toEqual([]);
  });

  test('keeps counts and sizes within what can be entered', () => {
    const { apps, warnings } = parseCloudFoundryApps(
      'applications:\n- name: big\n  instances: 500\n  memory: 200G\n',
    );

    expect(apps[0].instances).toBe(GUIDED_LIMITS.instances.max);
    expect(apps[0].memoryMb).toBe(65536);
    expect(warnings).toHaveLength(1);
  });
});

describe('bound services', () => {
  test('are read from a manifest and mapped to the backing services', () => {
    const { apps, services } = parseCloudFoundryApps(`applications:
  - name: web
    memory: 1G
    services:
      - orders-PostgreSQL
      - my-xsuaa
      - destination
  - name: api
    services: [hana-db, Redis-cache, enterprise-messaging]
    memory: 512M
  - name: worker
    services:
    - name: files-objectstore
    memory: 256M
`);
    expect(apps.map(({ name, memoryMb }) => [name, memoryMb])).toEqual([
      ['web', 1024],
      ['api', 512],
      ['worker', 256],
    ]);
    expect(services).toEqual([
      'postgresql',
      'hana',
      'object-store',
      'messaging',
      'other',
    ]);
  });

  test('are none when the manifest binds nothing, and for cf apps', () => {
    expect(
      parseCloudFoundryApps('applications:\n  - name: a\n    memory: 1G\n')
        .services,
    ).toEqual([]);
    expect(
      parseCloudFoundryApps(`name   requested state   instances   memory   disk   urls
web    started           2/2         1G       1G     web.example.com`).services,
    ).toEqual([]);
  });

  test('are matched by keyword, whatever the case', () => {
    expect(serviceId('PostgreSQL-Prod')).toBe('postgresql');
    expect(serviceId('Event-Mesh')).toBe('messaging');
    expect(serviceId('kafka')).toBe('messaging');
    expect(serviceId('my-s3-bucket')).toBe('object-store');
    expect(serviceId('xsuaa')).toBe('other');
  });
});
