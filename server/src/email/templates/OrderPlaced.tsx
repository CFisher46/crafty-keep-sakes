import { Heading } from '@react-email/heading';
import { Hr } from '@react-email/hr';
import { Text } from '@react-email/text';
import EmailLayout from '../components/EmailLayout';
import EmailHeader from '../components/EmailHeader';
import EmailButton from '../components/EmailButton';

export interface OrderPlacedProps {
  orderId: number;
  invoiceNumber: string;
  totalDue: string;
  invoiceUrl: string;
  items: Array<{ name: string; quantity: number }>;
}

export default function OrderPlaced({ orderId, invoiceNumber, totalDue, invoiceUrl, items }: OrderPlacedProps) {
  return (
    <EmailLayout preview="A new order has been placed">
      <EmailHeader />
      <Heading as="h2" style={{ color: '#2B2623', fontFamily: 'Georgia, serif', fontWeight: 400 }}>
        New order placed
      </Heading>
      <Text><strong>Order:</strong> #{orderId}</Text>
      <Text><strong>Invoice:</strong> {invoiceNumber}</Text>
      <Text><strong>Total:</strong> {totalDue}</Text>
      <Hr style={{ borderColor: '#E4DDD3' }} />
      <Text><strong>Items</strong></Text>
      {items.map((item, index) => (
        <Text key={index}>{item.quantity} x {item.name}</Text>
      ))}
      <Text>Check the invoice for the current payment status.</Text>
      <EmailButton href={invoiceUrl}>View invoice</EmailButton>
    </EmailLayout>
  );
}
