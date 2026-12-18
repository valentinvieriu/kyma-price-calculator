import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from 'playwright-core';

const baseURL = process.env.CYPRESS_BASE_URL ?? 'http://localhost:3000';

test('Chrome WebMCP, UI5 and the estimate agree after edits and reload', async (t) => {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-features=WebMCP'],
  });
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL, locale: 'en-US' });
  page.setDefaultTimeout(10000);
  const preset = 'Running time presets';
  const group = page.getByRole('listbox', { name: preset });
  const call = (name, input = {}) => page.webmcp.callTool(name, input);
  const find = async (label) => {
    const matches = (await call('query', { text: label })).filter(
      (entry) => entry.label === label,
    );
    assert.equal(matches.length, 1, label);
    return matches[0];
  };
  const discover = async () => {
    await group.waitFor();
    const tools = await page.webmcp.tools();
    assert.deepEqual(tools.map((tool) => tool.name).sort(), [
      'act',
      'query',
      'snapshot',
    ]);
    const controls = await call('snapshot');
    assert.equal(controls.filter((entry) => entry.label === preset).length, 1);
    assert.ok(!controls.some((entry) => entry.label === 'Reset'));
  };
  const act = async ({ ref, actions }, action, ...args) => {
    assert.ok(actions.includes(action));
    const result = await call('act', { steps: [{ ref, action, args }] });
    assert.equal(result.ok, true);
    assert.deepEqual(result.steps, [{ step: 0, ref }]);
  };
  const checkWeek = async () => {
    await page
      .getByRole('option', { name: '1 Week', selected: true })
      .waitFor();
    assert.equal(await page.locator('#hours-input input').inputValue(), '168');
    assert.equal((await find(preset)).value, '168');
    assert.equal((await find('Running Hours')).value, 168);
    const [answer] = await call('query', { kind: 'estimate' });
    assert.match(answer.value, /181\.44 EUR · 181\.44 CU per week/);
    assert.match(
      await page.locator('#total-in-currency').innerText(),
      /181\.44/,
    );
    assert.match(await page.locator('#total-cost').innerText(), /181\.44 CU/);
  };

  await page.goto('/#mode=advanced');
  await discover();
  const sections = await find('Configuration section');
  const [anchors] = await call('query', { within: sections.ref });
  const billing = anchors.items.find((item) => item.label === 'Billing');
  await act(sections, 'setValue', billing.value);
  await page.getByRole('tab', { name: 'Billing', selected: true }).waitFor();
  assert.equal(await page.locator('#billing-section:focus').count(), 1);
  const control = await find(preset);
  const [choices] = await call('query', { within: control.ref });
  const week = choices.items.find((item) => item.label === '1 Week');
  await act(control, 'setValue', week.value);
  await t.waitFor(checkWeek);

  await page.reload();
  await discover();
  await t.waitFor(checkWeek);

  await page.getByRole('option', { name: '1 Day' }).click();
  await t.waitFor(async () => assert.equal((await find(preset)).value, '24'));
  await page.keyboard.press('ArrowRight');
  assert.equal((await find(preset)).value, '24');
  await page.keyboard.press('Space');
  await t.waitFor(checkWeek);

  // Exercise each remaining UI5 adapter through the browser's registered tools.
  const load = await find('Base Pool Estimated Load');
  const select = page.getByRole('combobox', { name: load.label });
  for (const open of [true, false]) {
    await act(load, 'setOpen', open);
    await t.waitFor(async () =>
      assert.equal(await select.getAttribute('aria-expanded'), String(open)),
    );
  }
  const peaks = load.items.find((item) => item.label === 'Daily peaks');
  await act(load, 'setValue', peaks.value);
  await t.waitFor(async () =>
    assert.match(await page.locator('#total-cost').innerText(), /304\.82 CU/),
  );
  const breakdown = page.locator('#cost-summary');
  const rows = breakdown.locator('.cost-split-lines');
  const flow = breakdown.getByRole('img', { name: /^Cost flow:/ });
  await rows.waitFor();
  assert.equal(await flow.count(), 0);
  await act(
    await find('Persistent Volumes: Your application data'),
    'setValue',
    33,
  );
  await page
    .getByText('Billed as 96 GiB (3 blocks)', { exact: false })
    .first()
    .waitFor();
  await flow.waitFor();
  assert.equal(await rows.isVisible(), false);
  assert.match(await flow.getAttribute('aria-label'), /Persistent Volumes/);
  await act(await find('Autoscaling scenario'), 'setValue', 'max');
  await page
    .getByRole('option', { name: /^Maximum .*EUR/, selected: true })
    .waitFor();
  await act(await find('How Base Pool Is Priced'), 'setOpen', true);
  await page.locator('#base-pool ui5-panel:not([collapsed])').waitFor();

  await act(await find('Cost Flow'), 'press');
  const dialog = page.getByRole('dialog', { name: 'Cost Flow' });
  await dialog.waitFor();
  await page.locator('#cost-flow-close:focus-within').waitFor();
  const foreground = await call('snapshot');
  assert.deepEqual(
    foreground.map((entry) => entry.component),
    ['dialog'],
  );
  await act(foreground[0], 'setOpen', false);
  await dialog.waitFor({ state: 'hidden' });
  assert.equal((await call('query', { kind: 'estimate' })).length, 1);

  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await discover();
  await act(await find('Cost Breakdown'), 'press');
  await flow.waitFor();
  assert.equal(await rows.isVisible(), false);
  await act(await find('Autoscaling scenario'), 'setValue', 'min');
  await rows.waitFor();
  assert.equal(await flow.count(), 0);
  await page.keyboard.press('Escape');
  await breakdown.waitFor({ state: 'hidden' });
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.goto('/#mode=simple');
  await page.getByRole('listbox', { name: 'Starting point' }).waitFor();
  await act(await find('Starting point'), 'setValue', 'new');
  await page
    .getByRole('option', { name: /planning something new/, selected: true })
    .waitFor();
});
