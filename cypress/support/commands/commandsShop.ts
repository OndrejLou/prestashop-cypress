import { loginPage } from '../pages/shop/LoginPage.cy';

const readCredential = (key: 'SHOP_CUSTOMER_EMAIL' | 'SHOP_CUSTOMER_PASSWORD'): string => {
  const value = Cypress.env(key) as string | undefined;
  if (!value) {
    throw new Error(`Chybí ${key}. Lokálně ho doplň do cypress.env.json, v pipeline je to secret repozitáře.`);
  }
  return value;
};

export const customerCredentials = (): { email: string; password: string } => ({
  email: readCredential('SHOP_CUSTOMER_EMAIL'),
  password: readCredential('SHOP_CUSTOMER_PASSWORD')
});

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /** Přihlásí uloženého zákazníka přes cy.session. Pro testy, které přihlášení jen potřebují. */
      logIntoShop(): Chainable<void>;
    }
  }
}

Cypress.Commands.add('logIntoShop', () => {
  const { email, password } = customerCredentials();
  cy.session('shop-customer', () => {
    loginPage.open();
    loginPage.signIn(email, password);
    loginPage.elements.logout().should('exist');
  });
});
