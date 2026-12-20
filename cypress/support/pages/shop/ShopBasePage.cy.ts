import { CURRENCY_CODE, CurrencyKey } from '../../data/catalog';

// Hlavička, která je na každé stránce: jazyk, měna, hledání, košík, přihlášení.
export class ShopBasePage {
  header = {
    languageToggle: () => cy.get('.language-selector button'),
    languageOption: (isoCode: string) => cy.get(`.language-selector a[data-iso-code="${isoCode}"]`),
    currencyToggle: () => cy.get('.currency-selector button'),
    currencyOption: (code: string) => cy.get('.currency-selector a.dropdown-item').contains(code),
    searchInput: () => cy.get('#search_widget input[name="s"]'),
    cartLink: () => cy.get('#_desktop_cart'),
    cartCount: () => cy.get('#_desktop_cart .cart-products-count'),
    userInfo: () => cy.get('#_desktop_user_info')
  };

  switchLanguage(isoCode: 'cs' | 'en'): void {
    this.header.languageToggle().click();
    this.header.languageOption(isoCode).click();
  }

  switchCurrency(currency: CurrencyKey): void {
    this.header.currencyToggle().click();
    this.header.currencyOption(CURRENCY_CODE[currency]).click();
  }

  search(term: string): void {
    this.header.searchInput().clear().type(`${term}{enter}`);
  }
}
