import { Step } from './cost';

context('Configure a cluster', () => {
  it('updates the estimate as each section is configured', () => {
    cy.visit('/#mode=advanced');

    // The default load is steady, so the base pool is billed at its minimum.
    cy.get('#total-cost .value').contains('777,60');

    // Base worker node pool
    cy.selectOption('base-pool-vm-size', '4 vCPU');
    cy.costShouldBe(Step.BASE_VM_SIZE_INCREASE);

    cy.typeIntoStepInput('base-pool-nodes', 10);
    cy.costShouldBe(Step.BASE_AUTOSCALER_INCREASE);

    cy.typeIntoStepInput('base-pool-volume', 64);
    cy.costShouldBe(Step.BASE_ADDITIONAL_NODE_VOLUME_INCREASE);

    // Additional worker node pool
    cy.get('ui5-toolbar-button[text="Add Pool"]').click();
    cy.costShouldBe(Step.WORKER_ADD_NODE);

    cy.get('#machine-setup-0-machine-type')
      .contains('Compute Optimized')
      .click();
    cy.costShouldBe(Step.WORKER_TYPE_CHANGE);

    cy.selectOption('machine-setup-0-vm-size', '8 vCPU · 16 GiB');
    cy.costShouldBe(Step.WORKER_SIZE_CHANGE);

    cy.typeIntoStepInput('machine-setup-0-nodes', 5);
    cy.costShouldBe(Step.WORKER_AUTOSCALER_INCREASE);

    // Storage: values are billed in 32 GiB blocks
    cy.typeIntoStepInput('gib-quantity-input', 160);
    cy.costShouldBe(Step.STORAGE_GIB_INCREASE);

    cy.typeIntoStepInput('nfs-gib-quantity-input', 160);
    cy.costShouldBe(Step.STORAGE_NFS_GIB_INCREASE);

    // Additional services
    cy.selectOption('redis-select', 'Standard4');
    cy.costShouldBe(Step.ADDITIONAL_REDIS_INCREASE);

    // The configuration is kept in the URL, so reloading restores it.
    cy.reload();
    cy.get('#total-cost .value').contains('8.335,35');

    cy.get('#export-menu-button').click();
    cy.get('ui5-menu-item[data-format="CSV"]').click();
    cy.readFile('cypress/downloads/Kyma-Price-Calculations.csv').should(
      'exist',
    );

    cy.get('#export-menu-button').click();
    cy.get('ui5-menu-item[data-format="XLSX"]').click();
    cy.readFile('cypress/downloads/Kyma-Price-Calculations.xlsx').should(
      'exist',
    );

    // Back to the default: 3 nodes at a steady load.
    cy.get('ui5-toolbar-button[text="Reset"]').click();
    cy.get('#total-cost .value').contains('777,60');
  });
});

context('Billing details users can verify', () => {
  it('keeps requested storage sizes and shows how they are billed', () => {
    cy.visit('/#mode=advanced');

    cy.typeIntoStepInput('gib-quantity-input', 33);
    cy.get('ui5-step-input#gib-quantity-input').should(
      'have.prop',
      'value',
      33,
    );
    cy.get('#storage-section').contains('Billed as 64 GiB (2 blocks)');
    // 2 blocks − 1 free = 1 block × 0.02 × 720 h
    cy.get('#storage-cost .value').contains('14,40 CU');
  });

  it('accepts a conversion rate with one decimal', () => {
    cy.visit('/#mode=advanced');

    cy.typeIntoStepInput('conversion-rate-input', 0.8);
    cy.get('ui5-step-input#conversion-rate-input').should(
      'have.prop',
      'valueState',
      'None',
    );

    // 777.60 CU × 0.80 = 622.08 EUR, CU unchanged
    cy.get('#total-in-currency').contains('622,08');
    cy.get('#total-cost .value').contains('777,60 CU');
  });
});

context('Reset', () => {
  it('clears inputs changed with the +/− buttons', () => {
    cy.visit('/#mode=advanced');

    cy.clickStepInputButton('nfs-gib-quantity-input', 'increase');
    cy.stepInputText('nfs-gib-quantity-input').should('have.value', '32');

    cy.get('ui5-toolbar-button[text="Reset"]').click();
    cy.stepInputText('nfs-gib-quantity-input').should('have.value', '0');
    cy.get('#storage-cost .value').contains('0,00 CU');
  });
});

context('Running hours', () => {
  it('can be set from the total with a preset', () => {
    cy.visit('/#mode=advanced');

    cy.get('.hours-presets').contains('1 Week').click();

    // 5.04 nodes on average (daily peaks) × 0.36 CU/h × 168 h
    cy.get('#total-cost .value').contains('304,82');
    cy.get('#cost-summary').contains('168 h');
    cy.stepInputText('hours-input').should('have.value', '168');
  });
});

context('Resources', () => {
  it('shows what each node gets and the cluster totals', () => {
    cy.visit('/#mode=advanced');

    cy.typeIntoStepInput('base-pool-volume', 40);
    cy.get('#base-pool').contains(
      '2 vCPU · 8 GiB RAM · 120 GiB disk (80 GiB included + 40 GiB extra)',
    );
    // Charged for whole blocks: 40 GiB extra is billed as 64 GiB.
    cy.get('#base-pool').contains('3 nodes × 2 blocks (64 GiB)');

    cy.get('ui5-toolbar-button[text="Add Pool"]').click();
    cy.get('#cluster-resources').contains('4');
    cy.get('#cluster-resources').contains('440 GiB');
  });
});

context('Autoscaling', () => {
  it("estimates the bill from each pool's load profile", () => {
    cy.visit('/#mode=advanced');

    // Default: 3 nodes, up to 20, steady (0 % at maximum): the estimate is
    // the minimum, 3 × 0.36 CU/h × 720 h
    cy.get('#total-cost .value').contains('777,60');
    cy.get('#cost-range-min').contains('777,60');
    cy.get('#cost-range-max').contains('5.184,00');

    // 3 + 17 × 30 % = 8.1 nodes on average
    cy.selectOption('base-pool-load', 'Business hours');
    cy.get('#total-cost .value').contains('2.099,52');
    cy.get('#cost-range-estimated').contains('2.099,52');
    cy.get('#cost-summary').contains('Estimated load: Business hours');
  });
});
