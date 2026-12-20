import { ShopBasePage } from './ShopBasePage.cy';

class ProductPage extends ShopBasePage {
  url = (path: string): string => path;

  elements = {
    title: () => cy.get('h1.h1'),
    price: () => cy.get('.product-prices .current-price-value'),
    regularPrice: () => cy.get('.product-prices .regular-price'),
    discount: () => cy.get('.product-prices .discount'),
    availability: () => cy.get('.product-quantities .label'),
    size: () => cy.get('#group_1'),
    color: (name: string) => cy.get(`input[name="group[2]"][title="${name}"]`),
    quantity: () => cy.get('#quantity_wanted'),
    addToCart: () => cy.get('[data-button-action="add-to-cart"]'),
    cartModal: () => cy.get('#blockcart-modal')
  };

  open(path: string): void {
    cy.visit(this.url(path));
  }

  selectSize(size: string): void {
    this.elements.size().select(size);
  }

  selectColor(name: string): void {
    this.elements.color(name).check({ force: true });
  }

  addToCart(): void {
    this.elements.addToCart().should('be.enabled').click();
    // Shop po vložení otevře potvrzovací okno. Další krok čeká, až se objeví.
    this.elements.cartModal().should('be.visible');
  }
}

export const productPage = new ProductPage();
