// Autor: Ondřej Loukota (@OndrejLou)
import { loginPage } from '../../support/pages/shop/LoginPage.cy';
import { customerCredentials } from '../../support/commands/commandsShop';
import { LABELS } from '../../support/data/labels';

describe('PS-LOGIN-01 Přihlášení a odhlášení', { tags: ['@nightly', '@PS-LOGIN-01'] }, () => {
  it('uložený zákazník se přihlásí formulářem a odhlásí', () => {
    // Bez cy.session: test ověřuje právě přihlašovací formulář.
    const { email, password } = customerCredentials();
    loginPage.open();
    loginPage.signIn(email, password);
    loginPage.elements.logout().should('contain', LABELS.headerSignOut.cs);
    loginPage.signOut();
    loginPage.header.userInfo().should('contain', LABELS.headerSignIn.cs);
  });
});
