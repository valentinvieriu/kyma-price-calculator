import { applyStepOnPrice } from './cost';

// Must match formatCost in src/utils/format.ts
const formatCost = (num) =>
  num.toLocaleString('de-DE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

// Keep the expected number format stable across browsers and reloads.
Cypress.on('window:before:load', (win) => {
  Object.defineProperty(win.navigator, 'language', { value: 'de-DE' });
});

Cypress.Commands.add('stepInputText', (id) => cy.get(`input#${id}`));

Cypress.Commands.add('clickStepInputButton', (id, direction) =>
  cy
    .stepInputText(id)
    .closest('.number-input')
    .find(
      `[data-slot="number-input-${direction === 'increase' ? 'increment' : 'decrement'}"]`,
    )
    .click(),
);

Cypress.Commands.add('typeIntoStepInput', (id, value) => {
  cy.stepInputText(id).type(`{selectall}${value}{enter}`);
  cy.stepInputText(id).blur();
});

Cypress.Commands.add('selectOption', (selectId, content) => {
  cy.get(`#${selectId}`).click();
  cy.contains('[role="option"]', content).click();
});

Cypress.Commands.add('costShouldBe', (step) => {
  const expectedPrice = applyStepOnPrice(step);
  cy.get('#cost-summary').within(() => {
    cy.get('#nodes-cost .value').contains(
      `${formatCost(expectedPrice.Nodes)} CU`,
    );
    cy.get('#storage-cost .value').contains(
      `${formatCost(expectedPrice.Storage)} CU`,
    );
    cy.get('#additional-cost .value').contains(
      `${formatCost(expectedPrice.Additional)} CU`,
    );
    cy.get('#total-cost .value').contains(
      formatCost(expectedPrice.TotalCost.CapacityUnits),
    );
  });
  // The total in currency is the hero of the breakdown card (the footer's total on narrow screens).
  cy.get('#total-in-currency').contains(
    formatCost(expectedPrice.TotalCost.Currency),
  );
});
