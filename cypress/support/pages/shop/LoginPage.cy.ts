import { ShopBasePage } from './ShopBasePage.cy';

class LoginPage extends ShopBasePage {
  url = (): string => '/cs/muj-ucet';

  elements = {
    email: () => cy.get('#login-form #field-email'),
    password: () => cy.get('#login-form #field-password'),
    submit: () => cy.get('#submit-login'),
    logout: () => cy.get('#_desktop_user_info a.logout')
  };

  open(): void {
    cy.visit(this.url());
  }

  // Údaje se píšou s log: false, aby nebyly v logu příkazů ani v reportu.
  signIn(email: string, password: string): void {
    this.elements.email().type(email, { log: false });
    this.elements.password().type(password, { log: false });
    this.elements.submit().click();
  }

  signOut(): void {
    this.elements.logout().click();
  }
}

export const loginPage = new LoginPage();
