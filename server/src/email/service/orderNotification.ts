import { createElement } from 'react';
import { getClientUrl } from '../../payments';
import { BUSINESS_EMAIL } from '../addresses';
import OrderPlaced from '../templates/OrderPlaced';
import { sendEmail } from './emailService';

type OrderNotification = {
  orderId: number;
  invoiceId: number;
  invoiceNumber: string;
  totalDue: number;
  items: Array<{ name: string; quantity: number }>;
};

export async function sendOrderNotification({ orderId, invoiceId, invoiceNumber, totalDue, items }: OrderNotification): Promise<void> {
  const invoiceUrl = `${getClientUrl()}/Reporting/invoices?invoice=${invoiceId}`;
  const total = `£${totalDue.toFixed(2)}`;

  await sendEmail({
    from: 'contact',
    email: BUSINESS_EMAIL,
    subject: `New Crafty Keepsakes order #${orderId}`,
    template: createElement(OrderPlaced, { orderId, invoiceNumber, totalDue: total, invoiceUrl, items }),
    text: [
      `New order #${orderId}`,
      `Invoice: ${invoiceNumber}`,
      `Total: ${total}`,
      '',
      'Items:',
      ...items.map((item) => `${item.quantity} x ${item.name}`),
      '',
      'Check the invoice for the current payment status.',
      `View invoice: ${invoiceUrl}`,
    ].join('\n'),
  });
}
