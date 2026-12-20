import { ShopBasePage } from './ShopBasePage.cy';

class SearchPage extends ShopBasePage {
  elements = {
    resultTitles: () => cy.get('#js-product-list .product-miniature .product-title'),
    resultByName: (name: string) => cy.contains('#js-product-list .product-miniature .product-title a', name),
    noResults: () => cy.get('#product-search-no-matches')
  };
}

export const searchPage = new SearchPage();
