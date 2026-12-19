import { renderToStaticMarkup } from 'react-dom/server';
import OrderPlaced from './OrderPlaced';
import VerifyEmail from './VerifyEmail';

it('renders the order summary, invoice link, and escaped item names', () => {
  const html = renderToStaticMarkup(OrderPlaced({
    orderId: 40,
    invoiceNumber: 'INV-40',
    totalDue: '£45.00',
    invoiceUrl: 'https://example.test/Reporting/invoices?invoice=90',
    items: [{ name: '<Tea Set>', quantity: 2 }, { name: 'Cup', quantity: 1 }],
  }));

  expect(html).toContain('New order placed');
  expect(html).toContain('INV-40');
  expect(html).toContain('£45.00');
  expect(html).toContain('2 x &lt;Tea Set&gt;');
  expect(html).toContain('1 x Cup');
  expect(html).toContain('href="https://example.test/Reporting/invoices?invoice=90"');
  expect(html).toContain('background-color:#5E7060');
  expect(html).toContain('View invoice');
  expect(html).toContain('Check the invoice for the current payment status.');
});

it('preserves the verification email button and destination', () => {
  const html = renderToStaticMarkup(VerifyEmail({
    name: 'Customer',
    verificationUrl: 'https://example.test/verify-email?token=test',
  }));

  expect(html).toContain('href="https://example.test/verify-email?token=test"');
  expect(html).toContain('background-color:#5E7060');
  expect(html).toContain('Verify my email');
  expect(html).toContain('This link will expire in 24 hours.');
});
