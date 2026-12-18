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
const load = 'Base Pool Estimated Load';
const storage = 'Persistent Volumes: Your application data';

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

  async function discover(label = load) {
    await page
      .getByRole(label === load ? 'combobox' : 'listbox', { name: label })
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

  // Resolve each choice from the current view. Changing a machine type, for
  // example, replaces the available sizes, and long lists need a query.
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

  await page.goto('/#mode=' + mode);
  await discover(mode === 'simple' ? 'Starting point' : load);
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
  await test('Guided answers survive Review, Advanced and a read-only Explain link', async (t) => {
    const { page, discover, set, setOpen, press, total, snapshot } =
      await calculator(t, 'simple');
    await set('Starting point', 'I am planning something new');
    await page
      .getByRole('option', { name: /planning something new/, selected: true })
      .waitFor();
    await set('Instances of application 1', 15);
    await press('Next Step');
    await press('Next Step');
    await set('Data Your Applications Keep on Disk', '50 GiB');
    await press('Review');
    await page.getByText('2 applications · 17 instances').waitFor();
    await total('806');
    const reviewUrl = page.url();
    await press('Settings');
    await set('Estimate precision', 'Nearest 5 EUR');
    await setOpen('Settings', false);
    await total('806', 'month', '805');
    assert.equal(page.url(), reviewUrl);

    await press('Edit Pricing');
    await set('Price per CU', 0.8);
    await total('806', 'month', '645', page.locator('.pricing-preview'));
    await setOpen('Settings', false);
    await total('806', 'month', '645');
    await page.getByText('720 h · 0.80 EUR/CU').waitFor();
    assert.notEqual(page.url(), reviewUrl);
    assert.equal(await page.locator('.guided-drift').count(), 0);

    await set('Calculator mode', 'Advanced');
    await discover();
    await total('806', 'month', '645');
    assert.match(page.url(), /#config=/);
    await page.goto(page.url().replace('#config=', '#mode=explain&config='));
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
    await setOpen('How Base Pool Is Priced', true);
    const pool = page.locator('#base-pool');
    await pool
      .getByText('120 GiB disk (80 GiB included + 40 GiB extra)')
      .waitFor();
    await pool.getByText('3 nodes × 2 blocks (64 GiB)').waitFor();

    await press('Add Pool');
    const resources = page.locator('#node-pools-section #cluster-resources');
    await resources.getByText('4–21').waitFor();
    await resources.getByText('440 GiB').waitFor();
    assert.equal(await page.locator('.cluster-machine').count(), 0);

    await set('Base Pool VM Size', '4 vCPU · 16 GiB RAM');
    await set('Base Pool Minimum Nodes', 10);
    await set('Base Pool Extra Disk per Node', 64);
    await set('Additional Pool 1 Machine Type', 'Compute Optimized');
    await set('Additional Pool 1 VM Size', '8 vCPU · 16 GiB RAM');
    await set('Additional Pool 1 Nodes', 5);
    await set(storage, 128);
    await set('Shared File Storage (NFS): Total shared capacity', 160);
    await set('Redis Cache Provisioned by Kyma (Legacy)', 'Standard4');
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
    assert.equal(
      await page.locator('#nfs-gib-quantity-input input').inputValue(),
      '0',
    );
    await press('Edit Pricing');
    await set('Price per CU', 0.8);
    await setOpen('Settings', false);
    await total('778', 'month', '622');
  });

  await test('Settings persist without rounding the estimate or the shared configuration', async (t) => {
    const { page, discover, set, find, press, setOpen, total } =
      await calculator(t);
    const settings = page.getByRole('button', { name: 'Settings' });
    const checkHeader = async () => {
      const brand = await page.locator('ui5-shellbar-branding').boundingBox();
      const mode = await page
        .getByRole('combobox', { name: 'Calculator mode' })
        .boundingBox();
      const gear = await settings.boundingBox();
      const width = page.viewportSize().width;
      assert.ok(
        mode.x >= brand.x + brand.width && mode.x - brand.x - brand.width < 40,
        'Mode sits beside the brand',
      );
      assert.ok(
        gear.x > mode.x + mode.width &&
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
    await page.getByRole('combobox', { name: 'Calculator mode' }).waitFor();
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
    await setOpen('How This Is Calculated', true);
    const equation = page.locator('#cost-summary .summary-calc-rows');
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
      .locator('#cost-summary .summary-calc-rows')
      .getByText('168 h', { exact: true });
    assert.equal(await calculation.count(), 0);
    await setOpen('How This Is Calculated', true);
    await calculation.waitFor();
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
    await set(storage, 33);
    await page.getByText('Billed as 96 GiB (3 blocks)').first().waitFor();
    await page.locator('#storage-cost').getByText('29 CU').waitFor();
    await flow.waitFor();
    assert.equal(await rows.isVisible(), false);
    assert.match(await flow.getAttribute('aria-label'), /Persistent Volumes/);
    await set('Autoscaling scenario', 'Maximum');
    await page
      .getByRole('option', { name: /^Maximum .*EUR/, selected: true })
      .waitFor();

    await press('Cost Flow');
    const dialog = page.getByRole('dialog', { name: 'Cost Flow' });
    await dialog.waitFor();
    await page.locator('#cost-flow-close:focus-within').waitFor();
    assert.deepEqual(
      (await snapshot()).map((entry) => entry.component),
      ['dialog'],
    );
    await setOpen('Cost Flow', false);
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
