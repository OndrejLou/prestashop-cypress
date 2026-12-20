import { ShopBasePage } from './ShopBasePage.cy';

class HomePage extends ShopBasePage {
  // Vždy s jazykem v cestě. Samotné '/' přesměruje podle jazyka prohlížeče.
  url = (language: 'cs' | 'en'): string => `/${language}/`;

  open(language: 'cs' | 'en'): void {
    cy.visit(this.url(language));
  }
}

export const homePage = new HomePage();
