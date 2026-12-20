import { ShopBasePage } from './ShopBasePage.cy';

class CategoryPage extends ShopBasePage {
  // Cesta je https z katalogu. Odkazy v menu vedou na http, proto se na ně neklikám.
  url = (path: string): string => path;

  elements = {
    productTitles: () => cy.get('#js-product-list .product-miniature .product-title'),
    productByName: (name: string) => cy.contains('#js-product-list .product-miniature .product-title a', name)
  };

  open(path: string): void {
    cy.visit(this.url(path));
  }
}

export const categoryPage = new CategoryPage();
