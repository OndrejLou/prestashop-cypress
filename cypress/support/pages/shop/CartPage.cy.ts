import { ShopBasePage } from './ShopBasePage.cy';

class CartPage extends ShopBasePage {
  url = (language: 'cs' | 'en' = 'cs'): string =>
    language === 'cs' ? '/cs/kosik?action=show' : '/en/cart?action=show';

  elements = {
    lines: () => cy.get('.cart-overview .cart-item'),
    lineByName: (name: string) => cy.contains('.cart-overview .cart-item', name),
    lineName: (name: string) => this.elements.lineByName(name).find('.product-line-info a.label'),
    linePrice: (name: string) => this.elements.lineByName(name).find('.product-line-grid-right .product-price'),
    lineAttributes: (name: string) => this.elements.lineByName(name).find('.product-line-info .value'),
    lineQuantity: (name: string) => this.elements.lineByName(name).find('input.js-cart-line-product-quantity'),
    lineRemove: (name: string) => this.elements.lineByName(name).find('.remove-from-cart'),
    emptyMessage: () => cy.get('.cart-overview .no-items'),
    totalLabel: () => cy.get('.cart-summary-line.cart-total .label'),
    totalValue: () => cy.get('.cart-summary-line.cart-total .value')
  };

  open(language: 'cs' | 'en' = 'cs'): void {
    cy.visit(this.url(language));
  }

  setQuantity(name: string, quantity: number): void {
    this.elements.lineQuantity(name).clear().type(`${quantity}{enter}`);
  }

  remove(name: string): void {
    this.elements.lineRemove(name).click();
  }
}

export const cartPage = new CartPage();
