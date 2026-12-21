import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import { chromium } from 'playwright-core';
import { preview } from 'vite-plus';

let browser;
let server;
let baseURL = process.env.E2E_BASE_URL;

before(async () => {
  if (!baseURL) {
    server = await preview({ preview: { port: 0 } });
    baseURL = server.resolvedUrls.local[0];
  }
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-features=WebMCP'],
  });
});

after(async () => {
  await Promise.all([browser?.close(), server?.close()]);
});

const preset = 'Running time presets';
const baseMachine = 'Base Pool Machine';
const load = 'Base Pool Estimated Load';
const storage = 'Persistent Volume 1 Size';
const firstVolume = 'Storage for application 1 in GiB';

async function calculator(t, mode = 'advanced') {
  const page = await browser.newPage({
    baseURL,
    locale: 'en-US',
    reducedMotion: 'reduce',
  });
  t.after(() => page.close());
  page.setDefaultTimeout(10000);
  const call = (name, input = {}) => page.webmcp.callTool(name, input);
  const snapshot = () => call('snapshot');

  async function discover(label = baseMachine) {
    await page
      .getByRole(label === baseMachine ? 'combobox' : 'button', {
        name: label,
      })
      .waitFor();
    const tools = await page.webmcp.tools();
    assert.deepEqual(tools.map((tool) => tool.name).toSorted(), [
      'act',
      'query',
      'snapshot',
    ]);
    const controls = await snapshot();
    assert.equal(controls.filter((entry) => entry.label === label).length, 1);
    assert.ok(
      !controls.some((entry) => ['Reset', 'Share'].includes(entry.label)),
    );
  }

  async function find(label) {
    const matches = (await call('query', { text: label })).filter(
      (entry) => entry.label === label,
    );
    assert.equal(
      matches.length,
      1,
      `Expected one agent control named "${label}"`,
    );
    return matches[0];
  }

  // Resolve choices from the current view. Changing the plan replaces
  // available regions, and long lists need a query.
  async function act(label, action, value) {
    const { ref, actions, items } = await find(label);
    assert.ok(actions.includes(action), `${label} must offer ${action}`);
    if (typeof value === 'string') {
      const options = items ?? (await call('query', { within: ref }))[0]?.items;
      const matches = (options ?? []).filter((item) =>
        item.label.startsWith(value),
      );
      assert.equal(matches.length, 1, `${label} must offer ${value} once`);
      value = matches[0].value;
    }
    const args = value === undefined ? [] : [value];
    const result = await call('act', { steps: [{ ref, action, args }] });
    assert.equal(
      result.ok,
      true,
      `${label} ${action} ${result.error?.message}`,
    );
    assert.deepEqual(result.steps, [{ step: 0, ref }]);
  }

  async function total(cu, period = 'month', eur = cu, scope = page) {
    const answers = await call('query', { kind: 'estimate' });
    assert.equal(answers.length, 1);
    const expected = `${eur} EUR · ${cu} CU per ${period}`;
    assert.ok(
      answers[0].value.includes(expected),
      `Expected ${expected}, got ${answers[0].value}`,
    );
    const card = scope.getByRole('group', { name: 'Current estimate' });
    await card.getByText(`${eur} EUR`, { exact: true }).waitFor();
    await card.getByText(`${cu} CU`).waitFor();
  }

  await page.goto(mode === 'home' ? '/' : '/#mode=' + mode);
  await discover(
    mode === 'home'
      ? 'Open Guided'
      : mode === 'simple'
        ? 'Add Application'
        : baseMachine,
  );
  return {
    page,
    discover,
    snapshot,
    find,
    total,
    set: (label, value) => act(label, 'setValue', value),
    press: (label) => act(label, 'press'),
    setOpen: (label, open) => act(label, 'setOpen', open),
  };
}

await describe('UI SDK via Chrome WebMCP', { concurrency: true }, async () => {
  await test('Home offers direct Advanced and single-page Guided starts on phones', async (t) => {
    const { page, discover, press, snapshot, total } = await calculator(
      t,
      'home',
    );
    const start = 'Open Guided';
    const home = page.getByRole('heading', {
      name: 'What Are You Starting With?',
    });
    await home.waitFor();
    assert.deepEqual((await snapshot()).map(({ label }) => label).toSorted(), [
      'Open Advanced',
      start,
      'Settings',
    ]);
    await press('Open Advanced');
    await discover();
    assert.equal(new URL(page.url()).hash, '#mode=advanced');
    await total('778');
    await page.goBack();
    await home.waitFor();
    await page.setViewportSize({ width: 390, height: 844 });
    await discover(start);
    const open = await page
      .getByRole('button', { name: 'Open Advanced' })
      .boundingBox();
    assert.ok(open && open.y >= 0 && open.y + open.height <= 844);
    await page.getByRole('button', { name: start }).press('Enter');
    await discover('Add Application');
    assert.match(page.url(), /#mode=simple&guide=/);
    const controls = await snapshot();
    assert.ok(controls.some(({ label }) => label === 'CPU for application 1'));
    assert.ok(
      !controls.some(({ label }) =>
        [
          'Review',
          'Start Over',
          'Reset',
          'Samples',
          'Copies of application 1',
          start,
        ].includes(label),
      ),
    );
    assert.ok(controls.some(({ label }) => label === 'Load'));
    assert.ok(controls.some(({ label }) => label === firstVolume));
    assert.equal(await page.getByText('Total Memory').count(), 0);
    const charts = page.locator('.guided-list-choice .kpc-line-micro-chart');
    assert.equal(await charts.count(), 4);
    const chart = await charts.last().boundingBox();
    assert.ok(chart && chart.width > 0 && chart.x + chart.width <= 390);
    assert.equal(await page.locator('ui5-wizard').count(), 0);
    assert.equal(
      await page.locator('ui5-dynamic-page[show-footer]').count(),
      0,
    );
    const handoff = page.getByRole('button', { name: 'Fine-Tune in Advanced' });
    const position = await handoff.boundingBox();
    assert.ok(
      position && position.y >= 0 && position.y + position.height < 844,
    );
    const guidedUrl = page.url();
    await handoff.press('Enter');
    await discover();
    await page.goBack();
    await handoff.waitFor();
    assert.equal(page.url(), guidedUrl);
    await page.locator('ui5-shellbar-branding').click();
    await home.waitFor();
    await discover(start);
    await page.getByRole('button', { name: 'Open Advanced' }).press('Enter');
    await discover();
    await page.locator('ui5-shellbar-branding').click();
    await home.waitFor();
    assert.equal(new URL(page.url()).hash, '');
    await page.goBack();
    await discover();
    assert.equal(new URL(page.url()).hash, '#mode=advanced');
  });

  await test('Guided keeps separate application volumes through keyboard edits, reload and Advanced', async (t) => {
    const { page, find, set, press, total, discover } = await calculator(
      t,
      'simple',
    );
    await total('778');
    const input = page.locator('#guided-app-0-volume input');
    await input.press('ArrowUp');
    await t.waitFor(async () => assert.equal(await input.inputValue(), '32'));
    await input.press('Enter');
    await t.waitFor(async () =>
      assert.equal((await find(firstVolume)).value, 32),
    );
    await total('792');
    await set(firstVolume, 16);
    assert.equal(await input.inputValue(), '16');
    await set('Storage for application 2 in GiB', 16);
    await total('806');
    await page.getByRole('radio', { name: /Steady/ }).press('ArrowDown');
    await t.waitFor(async () => assert.equal((await find('Load')).value, '12'));
    await set('Load', 'Business hours');
    await page
      .getByRole('radio', { name: /Business hours/, checked: true })
      .waitFor();
    await total('806');
    await page.reload();
    await discover('Add Application');
    assert.equal(await input.inputValue(), '16');
    assert.equal((await find('Load')).value, '30');
    await total('806');
    await press('Fine-Tune in Advanced');
    await discover();
    assert.equal((await find(storage)).value, 16);
    assert.equal((await find('Persistent Volume 2 Size')).value, 16);
    await total('806');
    await page.goBack();
    await discover('Add Application');
    await press('Add Application');
    await page.locator('#guided-app-2-name:focus-within').waitFor();
    await set('Storage for application 3 in GiB', 33);
    await total('835');
    await page
      .getByRole('button', { name: 'Remove application 2' })
      .press('Enter');
    await page.locator('#guided-app-1-name:focus-within').waitFor();
    assert.equal((await find('Storage for application 2 in GiB')).value, 33);
    await total('821');
  });

  await test('Guided keeps AI import drafts private and applies only the reviewed suggestion', async (t) => {
    const { page, discover, snapshot, total, find } = await calculator(
      t,
      'simple',
    );
    const original = page.url();
    const button = (name) => page.getByRole('button', { name, exact: true });
    const open = button('Import Applications with AI');
    await open.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Import Applications' });
    await dialog.waitFor();
    assert.deepEqual(await snapshot(), []);
    const text = page.locator('#guided-import-text textarea');
    for (const [label, pattern, title] of [
      ['Cloud Foundry', /applications:/, 'Employee Leave Requests'],
      ['Repository URL', /^https:/, 'Online Store'],
      ['Insert Sample Dictation', /sensors/, 'Factory Telemetry'],
      ['Description', /invoices/, 'Invoice Processing'],
    ]) {
      await button(label).press('Enter');
      await page.getByText(title, { exact: true }).waitFor();
      assert.match(await text.inputValue(), pattern);
      assert.equal(page.url(), original);
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await total('778');
    await open.press('Enter');
    await dialog.waitFor();
    assert.equal(await text.inputValue(), '');
    await button('Description').press('Enter');
    await button('Use These Applications').press('Enter');
    await dialog.waitFor({ state: 'hidden' });
    await total('1,163');
    assert.equal((await find('Storage for application 2 in GiB')).value, 48);
    assert.doesNotMatch(
      JSON.stringify(await snapshot()),
      /invoice-api|document-inbox|ERP|extraction-worker/,
    );
    await page.goBack();
    await discover('Add Application');
    assert.equal(page.url(), original);
    await total('778');
  });

  await test('Guided compares real pools and opens a migration from Explain Examples', async (t) => {
    const { page, press, set, find, total, discover } = await calculator(
      t,
      'simple',
    );
    await total('778');
    assert.equal(await page.getByText('Samples').count(), 0);
    await set('Sizing priority', 'Higher Resilience');
    await total('1,555');
    await page.getByText('Kyma Base Pool').waitFor();
    await page
      .getByRole('radio', { name: /Higher Resilience/ })
      .press('ArrowLeft');
    await t.waitFor(async () =>
      assert.equal((await find('Sizing priority')).value, 'cost'),
    );
    await total('778');
    await page
      .getByRole('combobox', { name: 'CPU for application 1' })
      .press('ArrowDown');
    await t.waitFor(async () =>
      assert.equal((await find('CPU for application 1')).value, '0.5'),
    );
    await set('CPU for application 1', '2 vCPU');
    await total('1,037');
    await page.goto('/#mode=explain-examples');
    const invoice = 'Open example Invoice Processing';
    await discover(invoice);
    await press(invoice);
    await discover('Add Application');
    assert.equal((await find('Storage for application 2 in GiB')).value, 48);
    assert.equal((await find('Storage for application 4 in GiB')).value, 16);
    assert.equal((await find('Load')).value, '12');
    await total('1,163');
    await set('Sizing priority', 'Higher Resilience');
    await total('1,982');
    await page.reload();
    await discover('Add Application');
    await total('1,982');
    assert.equal((await find('Sizing priority')).value, 'resilience');
    await press('Fine-Tune in Advanced');
    await discover();
    assert.equal(
      (await find('Additional Pool 1 Availability Zones')).value,
      'three',
    );
    assert.equal((await find('Additional Pool 1 Minimum Nodes')).value, 3);
    assert.equal((await find('Additional Pool 1 Maximum Nodes')).value, 6);
    await total('1,982');
    await page.goBack();
    await discover('Add Application');
    await total('1,982');
    await page.goBack();
    await discover(invoice);
  });

  await test('The live Guided estimate survives handoff, Back and a read-only Explain link', async (t) => {
    const { page, discover, set, setOpen, press, total, snapshot } =
      await calculator(t, 'home');
    await press('Open Guided');
    await page
      .getByRole('heading', { name: 'Applications', exact: true })
      .waitFor();
    assert.equal(
      await page.getByRole('listbox', { name: 'Starting point' }).count(),
      0,
    );
    await set('CPU for application 1', '1 vCPU');
    await set(firstVolume, 50);
    assert.doesNotMatch(page.url(), /view=/);
    assert.equal(
      await page
        .getByRole('button', { name: /^(Review|Start Over|Reset)$/ })
        .count(),
      0,
    );
    await total('806');
    const guidedUrl = page.url();
    await press('Settings');
    await set('Estimate precision', 'Nearest 5 EUR');
    await setOpen('Settings', false);
    await total('806', 'month', '805');
    assert.equal(page.url(), guidedUrl);

    await press('Edit Pricing');
    await set('Price per CU', 0.8);
    await total('806', 'month', '645', page.locator('.pricing-preview'));
    await setOpen('Settings', false);
    await total('806', 'month', '645');
    await page.getByText('720 h · 0.80 EUR/CU').waitFor();
    assert.notEqual(page.url(), guidedUrl);
    assert.equal(await page.locator('.guided-drift').count(), 0);

    const pricedGuidedUrl = page.url();
    await press('Fine-Tune in Advanced');
    await discover();
    await total('806', 'month', '645');
    assert.match(page.url(), /#config=/);
    const advancedUrl = page.url();
    await set(storage, 0);
    await total('778', 'month', '620');
    const editedUrl = page.url();
    assert.notEqual(editedUrl, advancedUrl);
    await page.goBack();
    await page.getByRole('button', { name: 'Fine-Tune in Advanced' }).waitFor();
    assert.equal(page.url(), pricedGuidedUrl);
    await total('806', 'month', '645');
    await page.goForward();
    await discover();
    assert.equal(page.url(), editedUrl);
    await total('778', 'month', '620');
    await page.goto(advancedUrl.replace('#config=', '#mode=explain&config='));
    await page
      .locator('.explain-answer')
      .getByRole('group', { name: 'Current estimate' })
      .waitFor();
    const entries = await snapshot();
    assert.deepEqual(
      entries.map((entry) => entry.component),
      ['estimate'],
    );
    assert.deepEqual(entries[0].actions, []);
    assert.match(entries[0].value, /645 EUR.*806 CU/);
    await page.getByText('720 h · 0.80 EUR/CU').waitFor();
    await page
      .locator('.explain-answer')
      .getByText('645.12 EUR', { exact: true })
      .waitFor();
  });

  await test('Advanced prices two pools, restores the shared estimate and exports it', async (t) => {
    const { page, discover, set, press, setOpen, total } = await calculator(t);
    await total('778');
    await set('Base Pool Extra Disk per Node', 40);
    await press('How Base Pool Is Priced');
    const pricing = page.locator(
      'ui5-dialog[header-text="How Base Pool Is Priced"]',
    );
    await pricing
      .getByText('120 GiB disk (80 GiB included + 40 GiB extra)')
      .waitFor();
    await pricing
      .locator('.equation')
      .getByText('Extra Disk Blocks (64 GiB)')
      .waitFor();
    await setOpen('How Base Pool Is Priced', false);
    await pricing.waitFor({ state: 'hidden' });

    await press('Add Pool');
    const resources = page.locator('#node-pools-section #cluster-resources');
    await resources.getByText('min 4 · max 21').waitFor();
    await resources.getByText('min 440 · max').waitFor();
    assert.equal(await page.locator('.cluster-machine').count(), 0);

    await set(baseMachine, '4 vCPU · 16 GiB RAM · General Purpose');
    await set('Base Pool Minimum Nodes', 10);
    await set('Base Pool Extra Disk per Node', 64);
    await set(
      'Additional Pool 1 Machine',
      '8 vCPU · 16 GiB RAM · Compute Optimized',
    );
    await set('Additional Pool 1 Minimum Nodes', 5);
    // Each Add renders a row; its control is then queried by name.
    await press('Add Persistent Volume');
    await page.getByLabel(storage).first().waitFor();
    await set(storage, 128);
    await press('Add Shared File Storage');
    await page.getByLabel('Shared File Storage 1 Size').first().waitFor();
    await set('Shared File Storage 1 Size', 160);
    await press('Add Redis Cache');
    await page.getByLabel('Redis Cache Tier').first().waitFor();
    await set('Redis Cache Tier', 'Standard4');
    await total('8,335');
    await page.reload();
    await discover();
    await total('8,335');

    // Downloads and Reset are deliberately unavailable to agents.
    for (const [name, extension] of [
      ['CSV', 'csv'],
      ['Excel (XLSX)', 'xlsx'],
    ]) {
      await page.getByRole('button', { name: 'Share', exact: true }).click();
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('menuitem', { name }).click(),
      ]);
      assert.equal(
        download.suggestedFilename(),
        `Kyma-Price-Calculations.${extension}`,
      );
      assert.equal(await download.failure(), null);
    }
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await total('778');
    assert.equal(await page.locator('#nfs-share-0').count(), 0);
    await press('Edit Pricing');
    await set('Price per CU', 0.8);
    await setOpen('Settings', false);
    await total('778', 'month', '622');
  });

  await test('Cloud discovery keeps the estimate and separates service warnings from cluster export', async (t) => {
    const { page, find, set, setOpen, press } = await calculator(t);
    const dialog = page.getByRole('dialog', { name: 'Settings' });
    const copy = page.getByRole('button', { name: 'Copy JSON' });
    await press('Add Shared File Storage');
    await page.getByLabel('Shared File Storage 1 Size').first().waitFor();
    const url = page.url();
    await press('Settings');
    await set('Settings section', 'Cloud & Region');
    await page.getByRole('button', { name: 'Explore Australia' }).click();
    await t.waitFor(async () =>
      assert.equal((await find('Map Area')).value, 'Australia'),
    );
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await setOpen('Provision This Cluster', true);
    await copy.waitFor();
    assert.ok(await copy.isDisabled());

    await press('Check NFS Availability');
    assert.equal((await find('Availability For')).value, 'nfs');
    await page
      .getByRole('option', { name: /Frankfurt · Azure/ })
      .press('Enter');
    await dialog.waitFor({ state: 'hidden' });
    await page
      .getByText(/NFS unavailable in germanywestcentral/)
      .first()
      .waitFor();
    await page.getByText(/NFS is unavailable here/).waitFor();
    assert.ok(await copy.isEnabled());
    await press('View WAF Rollout');
    assert.equal((await find('Availability For')).value, 'waf');
    await setOpen('Settings', false);
    await dialog.waitFor({ state: 'hidden' });
    await press('Check Snapshot Availability');
    assert.equal((await find('Availability For')).value, 'snapshot');
    await press('Use All Providers');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await copy.isDisabled());
    assert.equal(page.url(), url);
  });

  await test('Provisioning opens on demand and keeps the name and JSON private', async (t) => {
    const { page, find, set, setOpen, press, snapshot, total } =
      await calculator(t);
    await total('778');
    await page.setViewportSize({ width: 375, height: 812 });
    const url = page.url();
    const panel = 'Provision This Cluster';
    const header = page.getByRole('button', { name: panel });
    const json = page.getByRole('textbox', { name: 'Provisioning JSON' });
    const name = page.getByRole('textbox', { name: 'Cluster Name' });
    const copy = page.getByRole('button', { name: 'Copy JSON' });
    const plan = page.getByRole('combobox', { name: 'Cloud Provider' });
    await header.scrollIntoViewIfNeeded();
    assert.equal((await find(panel)).open, false);
    assert.equal(await plan.count(), 0);
    assert.equal(await json.count(), 0);
    await set('Configuration section', 'Provisioning');
    await page.locator('#provision-section:focus').waitFor();
    assert.equal((await find(panel)).open, true);
    assert.equal(await json.count(), 0);
    assert.ok(await copy.isDisabled());
    // Jumping before the panel expands leaves the header at the bottom.
    const strip = await page.locator('.advanced-strip').boundingBox();
    const heading = await header.boundingBox();
    assert.ok(
      heading.y >= strip.y + strip.height &&
        heading.y < strip.y + 2 * strip.height,
    );
    await press('Provider Settings');
    await plan.waitFor();
    assert.equal((await find('Cloud Provider')).value, 'all');
    await plan.press('ArrowDown');
    await t.waitFor(async () =>
      assert.equal((await find('Cloud Provider')).value, 'aws'),
    );
    await plan.press('ArrowDown');
    await t.waitFor(async () =>
      assert.equal((await find('Cloud Provider')).value, 'azure'),
    );
    await set('Map Area', 'US East');
    await set('Cluster Region', 'Virginia · Azure');
    await plan.waitFor({ state: 'hidden' });
    await name.fill('private cluster');
    await t.waitFor(async () => assert.ok(await copy.isDisabled()));
    assert.equal(await json.count(), 0);
    await name.fill('private-cluster');
    await t.waitFor(async () => {
      const { oidc, ...cluster } = JSON.parse(await json.inputValue());
      assert.deepEqual(cluster, {
        name: 'private-cluster',
        region: 'eastus',
        machineType: 'Standard_D2s',
        autoScalerMin: 3,
        autoScalerMax: 20,
      });
      assert.equal(oidc.list.length, 1);
      assert.equal(
        oidc.list[0].issuerURL,
        'https://kyma.accounts.ondemand.com',
      );
    });
    await t.waitFor(async () => assert.ok(await copy.isEnabled()));
    assert.ok(!(await json.isEditable()));
    assert.doesNotMatch(
      JSON.stringify(await snapshot()),
      /private-cluster|Cluster Name|Copy JSON|Provisioning JSON|kyma\.accounts\.ondemand\.com/,
    );
    assert.equal(page.url(), url);
    for (const control of [name, json, copy]) {
      const bounds = await control.boundingBox();
      assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 375);
    }
    const beforeCollapse = await json.inputValue();
    await header.press('Space');
    await json.waitFor({ state: 'detached' });
    assert.equal((await find(panel)).open, false);
    await setOpen(panel, true);
    assert.equal(await name.inputValue(), 'private-cluster');
    assert.equal(await json.inputValue(), beforeCollapse);
    assert.equal(page.url(), url);
    await press('Provider Settings');
    await set('Cloud Provider', 'Google Cloud');
    await set('Cluster Region', 'Frankfurt · Google Cloud');
    await t.waitFor(async () =>
      assert.equal(
        JSON.parse(await json.inputValue()).machineType,
        'n2-standard-2',
      ),
    );
    assert.equal(JSON.parse(await json.inputValue()).region, 'europe-west3');
    const disk = 'Base Pool Extra Disk per Node';
    const input = page.getByRole('textbox', { name: disk });
    const range = await find(disk);
    assert.equal(range.max, 100);
    assert.equal(range.step, 1);
    await set(disk, 96);
    await t.waitFor(async () => assert.equal(await input.inputValue(), '96'));
    await input.press('ArrowUp');
    await t.waitFor(async () => assert.equal(await input.inputValue(), '100'));
    await input.press('Enter');
    await t.waitFor(async () => {
      assert.equal(await input.inputValue(), '100');
      assert.equal(
        JSON.parse(await json.inputValue()).additionalVolumeSizeGi,
        100,
      );
    });
    await page.getByText('180 GiB per node', { exact: true }).waitFor();
    await total('950');
    await input.press('ArrowDown');
    await t.waitFor(async () => assert.equal(await input.inputValue(), '96'));
    await input.press('Enter');
    await t.waitFor(async () => assert.equal((await find(disk)).value, 96));
    await set(disk, 99);
    assert.equal(
      JSON.parse(await json.inputValue()).additionalVolumeSizeGi,
      99,
    );
    await press('Provider Settings');
    await set('Cloud Provider', 'Alibaba Cloud');
    await set('Cluster Region', 'Shanghai · Alibaba Cloud');
    await page.getByText(/Base Pool.*unavailable in cn-shanghai/).waitFor();
    await t.waitFor(async () => assert.ok(await copy.isDisabled()));
    assert.equal(await input.inputValue(), '99');
    await set(disk, 0);
    await t.waitFor(async () => assert.ok(await copy.isEnabled()));
    assert.ok(await input.isDisabled());
    assert.ok(
      !('additionalVolumeSizeGi' in JSON.parse(await json.inputValue())),
    );
    await total('778');
  });

  await test('Estimated Load previews a week and collapses after keyboard or agent selection', async (t) => {
    const { page, find, set, setOpen, total } = await calculator(t);
    const select = page.getByRole('combobox', { name: load });
    const options = page.getByRole('listbox', { name: load });
    const url = page.url();
    await select.press('Alt+ArrowDown');
    await page
      .getByRole('option', {
        name: /Daily peaks 12 % at maximum About 4 h at 20 nodes each weekday/,
      })
      .waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await options.waitFor({ state: 'hidden' });
    await page.locator('#base-pool-load:focus-within').waitFor();
    assert.equal(page.url(), url);
    await total('778');

    await select.press('Enter');
    await options.waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await options.waitFor({ state: 'hidden' });
    await t.waitFor(async () => assert.equal((await find(load)).open, false));
    assert.equal((await find(load)).value, '12');
    await page.getByText('86 h at 20 nodes', { exact: true }).waitFor();
    await total('1,306');

    await setOpen(load, true);
    await page
      .getByRole('option', {
        name: /Business hours 30 % at maximum About 10 h at 20 nodes each weekday/,
      })
      .waitFor();
    await set(load, 'Business hours');
    await options.waitFor({ state: 'hidden' });
    await page.getByText('216 h at 20 nodes', { exact: true }).waitFor();
    await total('2,100');
  });

  await test('Machine compares families at one CPU count and keeps the selected pair across plan changes', async (t) => {
    const { page, find, set, press, setOpen, total } = await calculator(t);
    const choose = async (provider, region, area) => {
      await press('Cloud & Region');
      await set('Cloud Provider', provider);
      if (area) await set('Map Area', area);
      await set('Cluster Region', region);
      await page
        .getByRole('dialog', { name: 'Settings' })
        .waitFor({ state: 'hidden' });
    };
    const original = page.url();
    await setOpen(baseMachine, true);
    const baseOptions = page.getByRole('option', { name: /vCPU · .* GiB RAM/ });
    await t.waitFor(async () => assert.equal(await baseOptions.count(), 7));
    assert.equal(
      await page.getByRole('option', { name: /AWS M7i/ }).count(),
      0,
    );
    await setOpen(baseMachine, false);
    await page
      .getByRole('listbox', { name: baseMachine })
      .waitFor({ state: 'hidden' });
    await choose('Amazon Web Services', 'Frankfurt · AWS');
    assert.equal(page.url(), original);
    await page.getByText('AWS · eu-central-1', { exact: true }).waitFor();
    const priceEdges = await page
      .locator('.section-head .section-subtotal')
      .evaluateAll((prices) =>
        prices.map((price) => price.getBoundingClientRect().right),
      );
    assert.equal(priceEdges.length, 3);
    assert.ok(Math.max(...priceEdges) - Math.min(...priceEdges) < 1);
    await press('Add Pool');
    const worker = 'Additional Pool 1 Machine';
    const picker = page.getByRole('combobox', { name: worker });
    const list = page.getByRole('listbox', { name: worker });
    const url = page.url();
    await picker.press('Alt+ArrowDown');
    await list.waitFor();
    const eight = page.getByRole('option', { name: /^8 vCPU/ });
    await t.waitFor(async () => assert.equal(await eight.count(), 3));
    await page
      .getByRole('option', {
        name: /8 vCPU · 16 GiB RAM Compute Optimized · AWS C7i · 4th Gen Intel Xeon · x86-64 2 GiB\/vCPU/,
      })
      .waitFor();
    await page
      .getByRole('option', {
        name: /8 vCPU · 32 GiB RAM General Purpose · AWS M7i · 4th Gen Intel Xeon · x86-64 4 GiB\/vCPU/,
      })
      .waitFor();
    await page
      .getByRole('option', {
        name: /8 vCPU · 64 GiB RAM Memory Intensive · AWS R8i · Intel Xeon 6 · x86-64 8 GiB\/vCPU/,
      })
      .waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Escape');
    await list.waitFor({ state: 'hidden' });
    assert.equal(page.url(), url);
    await setOpen(worker, true);
    await set(worker, '8 vCPU · 16 GiB RAM · Compute Optimized');
    await list.waitFor({ state: 'hidden' });
    await total('1,469');
    await choose('Amazon Web Services', 'London · AWS', 'Western Europe');
    await press('About Additional Pool 1 Machine');
    const details = page.locator('#machine-setup-0 .pool-machine .field-hint');
    await details.filter({ hasText: 'Sapphire Rapids' }).waitFor();
    const selected = (await find(worker)).value;
    const newUrl = page.url();
    await choose('Google Cloud', 'Frankfurt · Google Cloud');
    await details.filter({ hasText: 'AMD EPYC Milan 7B13' }).waitFor();
    await setOpen(worker, true);
    await page
      .getByRole('option', {
        name: /8 vCPU · 16 GiB RAM Compute Optimized · Google C2D · AMD EPYC Milan/,
        selected: true,
      })
      .waitFor();
    assert.equal(
      await page.getByRole('option', { name: /Memory Intensive/ }).count(),
      0,
    );
    await setOpen(worker, false);
    assert.equal((await find(worker)).value, selected);
    assert.equal(page.url(), newUrl);
    await total('1,469');
    await choose('Google Cloud', 'Tel Aviv', 'Middle East');
    assert.equal((await find(worker)).value, selected);
    await page
      .locator('#machine-setup-0 .pool-machine .field-note')
      .filter({ hasText: '0.96 CU/h · Estimate only' })
      .waitFor();
    await setOpen('Provision This Cluster', true);
    assert.ok(
      await page.getByRole('button', { name: 'Copy JSON' }).isDisabled(),
    );
    await press('Cloud & Region');
    await press('Use All Providers');
    await choose('Amazon Web Services', 'London · AWS');
    await page.getByText('AWS · eu-west-2', { exact: true }).waitFor();
    assert.equal((await find(worker)).value, selected);
    await details.filter({ hasText: 'Sapphire Rapids' }).waitFor();
    await t.waitFor(async () =>
      assert.ok(
        await page.getByRole('button', { name: 'Copy JSON' }).isEnabled(),
      ),
    );
    await choose('Google Cloud', 'Tel Aviv');
    await page.getByText('Google Cloud · me-west1', { exact: true }).waitFor();
    assert.equal((await find(worker)).value, selected);
    await details.filter({ hasText: 'No match in me-west1' }).waitFor();
    assert.equal(page.url(), newUrl);
    await total('1,469');
  });

  await test('A phone keeps machine size and load in sync with the pool', async (t) => {
    const { page, discover, set, setOpen, find, press, snapshot, total } =
      await calculator(t);
    await page.setViewportSize({ width: 375, height: 812 });
    await press('Add Pool');
    const machine = 'Additional Pool 1 Machine';
    const picker = page.getByRole('combobox', { name: machine });
    await picker.press('End');
    await t.waitFor(async () =>
      assert.equal(
        (await find(machine)).value,
        'Memory Intensive · 64 CPU - 512GiB RAM',
      ),
    );
    await setOpen(machine, true);
    const machineList = page.getByRole('listbox', { name: machine });
    const machineBounds = await machineList.boundingBox();
    assert.ok(
      machineBounds &&
        machineBounds.x >= 0 &&
        machineBounds.x + machineBounds.width <= 375,
    );
    await set(machine, '8 vCPU · 64 GiB RAM · Memory Intensive');
    await machineList.waitFor({ state: 'hidden' });
    const min = 'Additional Pool 1 Minimum Nodes';
    const max = 'Additional Pool 1 Maximum Nodes';
    const minimum = page.getByRole('textbox', { name: min });
    await minimum.press('ArrowUp');
    await t.waitFor(async () => assert.equal(await minimum.inputValue(), '2'));
    await minimum.press('Enter');
    await t.waitFor(async () => assert.equal((await find(max)).value, 2));
    assert.equal((await find(min)).value, 2);
    await set(max, 4);
    const maximum = page.getByRole('textbox', { name: max });
    await t.waitFor(async () =>
      assert.equal(
        await maximum.evaluate((input) => getComputedStyle(input).textAlign),
        'center',
      ),
    );
    const notes = page.locator('#machine-setup-0 .field-note');
    await notes.filter({ hasText: 'Autoscaling' }).waitFor();
    await notes.filter({ hasText: '720 h at 2 nodes' }).waitFor();
    const pool = page.locator('#machine-setup-0');
    const nodes = await maximum.boundingBox();
    const disk = await pool
      .getByText('Extra Disk', { exact: true })
      .boundingBox();
    assert.ok(nodes && disk && nodes.y + nodes.height <= disk.y);
    const poolLoad = 'Additional Pool 1 Estimated Load';
    await setOpen(poolLoad, true);
    const options = page.getByRole('listbox', { name: poolLoad });
    await page
      .getByRole('option', { name: /About 4 h at 4 nodes each weekday/ })
      .waitFor();
    const charts = pool.locator('ui5-option-custom .kpc-line-micro-chart');
    assert.equal(await charts.count(), 4);
    assert.ok(
      await charts.evaluateAll((items) =>
        items.every((chart) => {
          const option = chart
            .closest('ui5-option-custom')
            .getBoundingClientRect();
          const plot = chart.getBoundingClientRect();
          return (
            plot.height > 0 &&
            plot.top >= option.top &&
            plot.bottom <= option.bottom
          );
        }),
      ),
    );
    const bounds = await options.boundingBox();
    assert.ok(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 375);
    await set(poolLoad, 'Daily peaks');
    await options.waitFor({ state: 'hidden' });
    const edited = (await find('Current estimate')).value;
    await set(max, 2);
    assert.ok(!(await snapshot()).some((entry) => entry.label === poolLoad));
    await notes.filter({ hasText: 'Fixed size' }).waitFor();
    await page.reload();
    await discover();
    assert.equal((await find(min)).value, 2);
    assert.equal((await find(max)).value, 2);
    await set(max, 4);
    assert.equal((await find(poolLoad)).value, '12');
    assert.equal((await find('Current estimate')).value, edited);
    await set(max, 2);
    await press('Cost Breakdown');
    await total('2,160', 'month', '2,160', page.locator('#cost-summary'));
  });

  await test('Settings persist without rounding the estimate or the shared configuration', async (t) => {
    const { page, discover, set, find, press, setOpen, total } =
      await calculator(t);
    const settings = page.getByRole('button', { name: 'Settings' });
    const checkHeader = async () => {
      const brand = await page.locator('ui5-shellbar-branding').boundingBox();
      assert.equal(
        await page.getByRole('combobox', { name: 'Calculator mode' }).count(),
        0,
      );
      const gear = await settings.boundingBox();
      const width = page.viewportSize().width;
      assert.ok(
        gear.x > brand.x + brand.width &&
          gear.x + gear.width <= width &&
          width - gear.x - gear.width < 64,
      );
    };
    await checkHeader();
    await press('Settings');
    await set('Settings section', 'Pricing');
    await set('Price per CU', 0.8);
    await total('778', 'month', '622', page.locator('.pricing-preview'));
    await setOpen('Settings', false);
    const url = page.url();
    await total('778', 'month', '622');
    await press('Settings');
    const dialog = page.getByRole('dialog', { name: 'Settings' });
    await dialog.waitFor();
    assert.equal((await find('Estimate precision')).value, '1');
    await set('Estimate precision', 'Full precision');
    await setOpen('Settings', false);
    await total('777.60', 'month', '622.08');
    assert.equal(page.url(), url);
    await page.reload();
    await discover();
    await total('777.60', 'month', '622.08');

    await page.setViewportSize({ width: 375, height: 812 });
    await settings.waitFor();
    await checkHeader();
    await settings.press('Enter');
    await dialog.waitFor();
    await page.locator('#settings-close:focus-within').waitFor();
    await page.keyboard.press('Shift+Tab');
    await page
      .getByRole('radio', { name: /Full precision/, checked: true })
      .waitFor();
    await page.keyboard.press('ArrowDown');
    await page
      .getByRole('radio', { name: /Nearest 1 EUR/, checked: true })
      .waitFor();
    await set('Estimate precision', 'Nearest 10 EUR');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.locator('.settings-button:focus-within').waitFor();
    await total('778', 'month', '620');
    assert.equal(page.url(), url);
    await press('Cost Breakdown');
    await total('778', 'month', '620', page.locator('#cost-summary'));
    await page.getByText('720 h · 0.80 EUR/CU').waitFor();
    const edit = page.getByRole('button', { name: 'Edit Pricing' });
    await edit.press('Enter');
    await dialog.waitFor();
    assert.equal((await find('Settings section')).value, 'pricing');
    assert.equal((await find('Price per CU')).value, 0.8);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.locator('.edit-pricing:focus-within').waitFor();
    await total('778', 'month', '620', page.locator('#cost-summary'));
    await press('How This Is Calculated');
    const equation = page
      .locator('ui5-dialog[header-text="How This Is Calculated"]')
      .locator('.equation');
    for (const value of ['777.60 CU', '0.80 EUR/CU', '622.08 EUR']) {
      await equation.getByText(value, { exact: true }).waitFor();
    }
  });

  await test('Running hours agree across agent, reload, keyboard and load changes', async (t) => {
    const { page, discover, find, set, press, setOpen, total } =
      await calculator(t);
    const url = page.url();
    for (const name of ['Storage', 'Services']) {
      await set('Configuration section', name);
      await page
        .getByRole('tab', { name, exact: true, selected: true })
        .waitFor();
      await page.locator(`#${name.toLowerCase()}-section:focus`).waitFor();
      assert.equal(page.url(), url);
    }

    const hours = page.locator('#hours-input input');
    const checkWeek = async () => {
      await page
        .getByRole('option', { name: '1 Week', selected: true })
        .waitFor();
      assert.equal(await hours.inputValue(), '168');
      assert.equal((await find(preset)).value, '168');
      assert.equal((await find('Running Hours')).value, 168);
      await total('181', 'week', '181', page.locator('.pricing-preview'));
    };
    await press('Edit Pricing');
    await set(preset, '1 Week');
    await checkWeek();
    await page.reload();
    await discover();
    await total('181', 'week');
    await press('Edit Pricing');
    await checkWeek();

    // Let UI5 place the dialog's initial focus before typing in the field.
    await page.locator('#settings-close:focus-within').waitFor();
    await hours.fill('37');
    await hours.press('Enter');
    await t.waitFor(async () =>
      assert.equal((await find('Running Hours')).value, 37),
    );
    await page.reload();
    await discover();
    await press('Edit Pricing');
    assert.equal(await hours.inputValue(), '37');
    assert.equal(
      await page
        .getByRole('listbox', { name: preset })
        .getByRole('option', { selected: true })
        .count(),
      0,
    );

    await page.getByRole('option', { name: '1 Day' }).click();
    await t.waitFor(async () => assert.equal((await find(preset)).value, '24'));
    await page.keyboard.press('ArrowRight');
    assert.equal((await find(preset)).value, '24');
    await page.keyboard.press('Space');
    await checkWeek();
    await setOpen('Settings', false);
    await page.getByText('168 h · 1.00 EUR/CU').waitFor();

    const select = page.getByRole('combobox', { name: load });
    for (const open of [true, false]) {
      await setOpen(load, open);
      await t.waitFor(async () =>
        assert.equal(await select.getAttribute('aria-expanded'), String(open)),
      );
    }
    await set(load, 'Daily peaks');
    await total('305', 'week');
    const calculation = page
      .locator('ui5-dialog[header-text="How This Is Calculated"]')
      .getByText('168 h', { exact: true });
    assert.equal(await calculation.count(), 0);
    await press('How This Is Calculated');
    await calculation.waitFor();
  });

  await test('Free services show their limits and peer connections on a phone', async (t) => {
    const { page, set, find, press, total, setOpen } = await calculator(t);
    await page.setViewportSize({ width: 360, height: 800 });
    await set('Configuration section', 'Services');
    const url = page.url();
    const services = page.getByRole('region', { name: 'Additional Services' });
    assert.deepEqual(await services.locator('ui5-tag').allTextContents(), [
      'Free',
      'Free',
    ]);
    for (const [service, quantity] of [
      ['Web Application Firewall (WAF)', 'WAF Policies'],
      ['VPC Peering', 'VPC Peerings'],
    ]) {
      const group = services.getByRole('region', {
        name: service,
        exact: true,
      });
      await group.getByRole('listbox', { name: service }).waitFor();
      await group.getByRole('option', { name: 'Off' }).press('ArrowRight');
      await page.keyboard.press('Space');
      const input = page.getByRole('textbox', { name: quantity });
      await input.waitFor();
      const { value, min, max, step } = await find(quantity);
      assert.deepEqual([value, min, max, step], [1, 1, 10, 1]);
      await set(quantity, 9);
      await t.waitFor(async () => assert.equal(await input.inputValue(), '9'));
      await input.press('ArrowUp');
      await t.waitFor(async () => assert.equal(await input.inputValue(), '10'));
      await input.press('Enter');
      await t.waitFor(async () =>
        assert.equal((await find(quantity)).value, 10),
      );
      await input.press('ArrowUp');
      await input.press('Enter');
      assert.equal(await input.inputValue(), '10');
    }
    assert.equal(
      await services.getByText('10 of 10 · Limit reached').count(),
      2,
    );
    assert.equal(page.url(), url);
    await total('778');
    await press('Cost Breakdown');
    assert.equal((await find('Estimate view')).value, 'pricing');
    await set('Estimate view', 'Architecture');
    const figure = page.getByRole('figure', { name: 'Cluster architecture' });
    await figure.getByText('10 policies').waitFor();
    await figure.getByText('10 peer VPCs').waitFor();
    assert.equal(
      await figure.locator('.architecture-peers ui5-icon').count(),
      10,
    );
    for (const area of [services, figure]) {
      assert.ok(await area.evaluate((el) => el.scrollWidth <= el.clientWidth));
    }
    await page.setViewportSize({ width: 320, height: 680 });
    await page.getByRole('tab', { name: 'Estimated Cost' }).waitFor();
    const fullScreen = page.getByRole('dialog', {
      name: 'Cluster Architecture',
    });
    await page
      .getByRole('button', { name: 'View Architecture Full Screen' })
      .press('Enter');
    await fullScreen.waitFor();
    await page.keyboard.press('Escape');
    await fullScreen.waitFor({ state: 'hidden' });
    await set('Estimate view', 'Estimated Cost');
    const free = page.getByRole('list', { name: 'Free network services' });
    await free.getByText('WAF · 10 policies').waitFor();
    await free.getByText('10 VPC peerings').waitFor();
    assert.deepEqual(await free.locator('ui5-tag').allTextContents(), [
      'Free',
      'Free',
    ]);
    await setOpen('Cost Breakdown', false);
  });

  await test('Architecture shares the estimate and keeps free network settings local', async (t) => {
    const { page, discover, set, find, snapshot, press, total, setOpen } =
      await calculator(t);
    const url = page.url();
    const figure = page.getByRole('figure', { name: 'Cluster architecture' });
    await page
      .getByRole('tab', { name: 'Estimated Cost', selected: true })
      .waitFor();
    await set('Estimate view', 'Architecture');
    await figure.getByText('3–20 nodes').waitFor();
    assert.equal(
      await page.getByRole('group', { name: 'Current estimate' }).count(),
      0,
    );
    await page.getByRole('tab', { name: 'Architecture' }).press('ArrowLeft');
    await page.keyboard.press('Enter');
    await figure.waitFor({ state: 'hidden' });
    await t.waitFor(async () =>
      assert.equal((await find('Estimate view')).value, 'pricing'),
    );
    await set('Web Application Firewall (WAF)', 'On');
    await set('VPC Peering', 'On');
    assert.equal((await find('Estimate view')).value, 'pricing');
    await total('778');
    await set('Estimate view', 'Architecture');
    await figure.getByText('WAF', { exact: true }).waitFor();
    await figure.getByText('VPC Peering', { exact: true }).waitFor();
    await figure.getByText('1 policy', { exact: true }).waitFor();
    await figure.getByText('1 peer VPC', { exact: true }).waitFor();
    await set('WAF Policies', 4);
    await set('VPC Peerings', 3);
    await figure.getByText('3 zones (HA)').waitFor();
    await figure.getByText(/^Zone C, 1–6 nodes/).waitFor();
    assert.equal(page.url(), url);
    for (const count of [1, 2]) {
      for (let i = 0; i < 3; i++) await press('Add Persistent Volume');
      const mounts = figure.getByRole('img', { name: /^Example for node/ });
      assert.deepEqual(
        await mounts.allTextContents(),
        Array(3).fill(`×${count}`),
      );
    }
    await press('Add Pool');
    await press('Add Shared File Storage');
    await press('Add Redis Cache');
    await figure.getByText('Shared Across Pools').waitFor();
    const estimate = page.url();
    await press('View Architecture Full Screen');
    // The figure is slotted into the UI5 host alongside its internal dialog.
    const dialog = page.locator(
      'ui5-dialog[header-text="Cluster Architecture"]',
    );
    await page.getByRole('dialog', { name: 'Cluster Architecture' }).waitFor();
    await dialog.getByText('Kyma Runtime', { exact: true }).waitFor();
    await dialog.getByText('1 NFS share').waitFor();
    await dialog.getByText('1 Redis cache').waitFor();
    await dialog.getByText('4 policies').waitFor();
    await dialog.getByText('3 peer VPCs').waitFor();
    assert.equal(
      await dialog.locator('.architecture-peers ui5-icon').count(),
      3,
    );
    assert.deepEqual(
      (await snapshot()).map((c) => c.component),
      ['dialog'],
    );
    await setOpen('Cluster Architecture', false);
    await dialog.waitFor({ state: 'hidden' });
    assert.equal((await find('Estimate view')).value, 'architecture');
    assert.equal(page.url(), estimate);
    await page.reload();
    await discover();
    assert.equal((await find('Estimate view')).value, 'pricing');
    assert.equal(
      (await find('Additional Pool 1 Availability Zones')).value,
      'one',
    );
    await set('Estimate view', 'Architecture');
    await figure.getByText('1 NFS share').waitFor();
    assert.equal(await figure.getByText('WAF', { exact: true }).count(), 0);
    assert.equal(
      await figure.getByText('VPC Peering', { exact: true }).count(),
      0,
    );
  });

  await test('Availability zones explain resilience and apply node limits without confirmation', async (t) => {
    const { page, discover, set, find, press, total } = await calculator(t);
    const zones = 'Additional Pool 1 Availability Zones';
    const min = 'Additional Pool 1 Minimum Nodes';
    const max = 'Additional Pool 1 Maximum Nodes';
    const figure = page.getByRole('figure', { name: 'Cluster architecture' });
    const worker = figure.getByRole('group', { name: 'Additional Pool 1' });
    await press('Add Pool');
    await set(max, 6);
    const original = page.url();
    const choice = page.getByRole('listbox', { name: zones });
    const single = page.getByText(/apps running only in this pool/);
    const multiple = page.getByText(
      /Run copies of your app in different zones/,
    );
    await single.waitFor();
    await total('1,037');
    assert.match(
      await choice.getAttribute('aria-description'),
      /apps running only in this pool/,
    );
    await page.getByRole('option', { name: '1 Zone' }).press('ArrowRight');
    await page.keyboard.press('Space');
    await multiple.waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.notEqual(page.url(), original);
    await total('1,555');
    await t.waitFor(async () =>
      assert.match(
        await choice.getAttribute('aria-description'),
        /Run copies of your app/,
      ),
    );
    assert.equal((await find(min)).value, 3);
    assert.equal((await find(max)).value, 6);
    assert.equal((await find(min)).min, 3);
    assert.equal((await find('Estimate view')).value, 'pricing');
    await set('Estimate view', 'Architecture');
    await worker.getByText('3 zones (HA)').waitFor();
    assert.equal(await worker.locator('.pool-zones > div').count(), 3);
    await page.reload();
    await discover();
    assert.equal((await find(zones)).value, 'three');
    await multiple.waitFor();
    await set(zones, '1 Zone');
    await single.waitFor();
    await total('1,555');
    assert.equal((await find('Estimate view')).value, 'pricing');
    await set('Estimate view', 'Architecture');
    await worker.getByText('1 zone', { exact: true }).waitFor();
    assert.equal(await worker.locator('.pool-zones').count(), 0);
    await set(min, 0);
    assert.equal((await find(max)).min, 1);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.getByRole('button', { name: 'Cost Breakdown' }).waitFor();
    await total('778');
    await press('Cost Breakdown');
    await worker.getByText('0–6 nodes').waitFor();
    await figure.getByText('3 zones (HA)').waitFor();
    assert.equal(
      await figure.evaluate((el) => el.scrollWidth > el.clientWidth),
      false,
    );
    await page.keyboard.press('Escape');
    await figure.waitFor({ state: 'hidden' });
    await set(max, 1);
    await set(zones, '3 Zones');
    await multiple.waitFor();
    assert.equal(await page.getByRole('dialog').count(), 0);
    assert.equal((await find(min)).value, 3);
    assert.equal((await find(max)).value, 3);
    await total('1,555');
  });

  await test('Load and storage change the cost flow on desktop and phone', async (t) => {
    const { page, discover, snapshot, set, setOpen, press, total } =
      await calculator(t);
    await set(load, 'Business hours');
    await total('2,100');
    const breakdown = page.locator('#cost-summary');
    const rows = breakdown.locator('.cost-split-lines');
    const flow = breakdown.getByRole('img', { name: /^Cost flow:/ });
    await rows.waitFor();
    assert.equal(await flow.count(), 0);
    await press('Add Persistent Volume');
    await page.getByLabel(storage).first().waitFor();
    await set(storage, 33);
    await page.getByText('Billed as 64 GiB (2 blocks)').first().waitFor();
    await page.locator('#storage-cost').getByText('29 CU').waitFor();
    await flow.waitFor();
    assert.equal(await rows.isVisible(), false);
    assert.match(await flow.getAttribute('aria-label'), /Persistent Volumes/);
    await set('Autoscaling scenario', 'Maximum');
    await page
      .getByRole('option', { name: /^Maximum .*EUR/, selected: true })
      .waitFor();

    await press('How This Is Calculated');
    const dialog = page.locator(
      'ui5-dialog[header-text="How This Is Calculated"]',
    );
    await dialog.getByRole('img', { name: /^Cost flow:/ }).waitFor();
    await page.locator('[id^="how-close-"]:focus-within').waitFor();
    assert.deepEqual(
      (await snapshot()).map((entry) => entry.component),
      ['dialog'],
    );
    await setOpen('How This Is Calculated', false);
    await dialog.waitFor({ state: 'hidden' });
    await total('5,213');

    await page.setViewportSize({ width: 375, height: 812 });
    await page.reload();
    await discover();
    await press('Cost Breakdown');
    await flow.waitFor();
    assert.equal(await rows.isVisible(), false);
    await set('Autoscaling scenario', 'Minimum');
    await rows.waitFor();
    assert.equal(await flow.count(), 0);
    await page.keyboard.press('Escape');
    await breakdown.waitFor({ state: 'hidden' });
  });
});
