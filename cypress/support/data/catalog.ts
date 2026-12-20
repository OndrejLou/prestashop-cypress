// Známé zboží. Hodnoty jsou opsané ze stránek shopu (ověřeno 20. 12. 2026). Test ceny nepočítá.
export const HUMMINGBIRD = {
  name: 'Hummingbird printed t-shirt',
  clothesPath: '/cs/3-clothes',
  productPath: '/cs/men/1-1-hummingbird-printed-t-shirt.html',
  productPathEn: '/en/men/1-1-hummingbird-printed-t-shirt.html',
  size: 'S',
  color: 'Bílá',
  otherSize: 'M',
  otherColor: 'Černá',
  availability: 'Skladem',
  discountLabel: 'Sleva 20%',
  currencySymbol: { czk: 'Kč', eur: '€', usd: '$' },
  priceWithVat: { czk: '23,14 Kč', eur: '0,95 €', usd: '1,05 $' },
  priceBeforeDiscount: { czk: '28,92 Kč', eur: '1,19 €', usd: '1,31 $' },
  cartLineByQuantity: { '1': '23,14 Kč', '2': '46,27 Kč' }
};

export const CURRENCY_CODE = { czk: 'CZK', eur: 'EUR', usd: 'USD' } as const;

export type CurrencyKey = keyof typeof CURRENCY_CODE;
