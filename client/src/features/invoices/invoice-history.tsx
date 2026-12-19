import { useContext, useMemo, useState } from 'react';
import { Box, ResponsiveContext, Select, Text, TextInput } from 'grommet';
import { ui } from '../../helpers/theme';
import { ActionButton } from '../landingPage/components/ActionButton';
import type { InvoiceOrder } from '../../types';

interface InvoiceHistoryProps {
  orders: InvoiceOrder[];
  title?: string;
  showCustomer?: boolean;
  tableMaxHeight?: string;
  onOpenInvoice: (invoiceId: string) => void;
}

const HIGHLIGHT_BACKGROUND = '#EEF3EC';

const cellStyle: React.CSSProperties = {
  padding: '12px',
  whiteSpace: 'nowrap',
  color: ui.ink,
};

const headingStyle: React.CSSProperties = {
  textAlign: 'left',
  width: 'auto',
  padding: '12px',
  fontWeight: 500,
  fontSize: '12px',
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: ui.ink,
};

function InvoiceHistory({ orders, title = 'My Invoices', showCustomer = false, tableMaxHeight = '320px', onOpenInvoice }: InvoiceHistoryProps) {
  const isMobile = useContext(ResponsiveContext) === 'small' && !showCustomer;
  const [statusFilter, setStatusFilter] = useState('all');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<number | null>(null);

  const filteredOrders = useMemo(
    () =>
      orders.filter((order) => {
        const matchesStatus =
          statusFilter === 'all' || order.order_status === statusFilter;
        const needle = invoiceSearch.toLowerCase();
        const matchesInvoice =
          !needle ||
          [order.invoice_number, order.customer_name, order.customer_email]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(needle));

        return matchesStatus && matchesInvoice;
      }),
    [invoiceSearch, orders, statusFilter]
  );

  const openSelectedInvoice = () => {
    const selectedOrder = filteredOrders.find((order) => order.id === selectedOrderId);
    if (selectedOrder) {
      onOpenInvoice(String(selectedOrder.invoice_id ?? selectedOrder.id));
    }
  };

  return (
    <Box border={{ color: ui.line }} pad="medium" gap={isMobile ? '16px' : 'small'} background="white">
      {!isMobile && <Text as="h2" margin="none" style={{ fontFamily: ui.serif, fontSize: '22px', fontWeight: 400, color: ui.ink }}>
        {title}
      </Text>}
      {orders.length === 0 ? (
        <Text>No orders yet.</Text>
      ) : (
        <>
          <Box direction={isMobile ? 'column' : 'row'} gap={isMobile ? '12px' : 'small'} wrap={!isMobile} align={isMobile ? 'stretch' : 'center'}>
            <Box width={isMobile ? undefined : '180px'}>
              <Select
                aria-label="Filter by order status"
                options={['all', 'placed', 'fulfilled', 'cancelled']}
                value={statusFilter}
                onChange={({ option }) => setStatusFilter(String(option))}
              />
            </Box>
            <Box flex={isMobile ? false : 'grow'} width={isMobile ? undefined : '220px'}>
              <TextInput
                placeholder={showCustomer ? 'Search invoice number, customer or email' : 'Search invoice number'}
                value={invoiceSearch}
                onChange={(event) => setInvoiceSearch(event.target.value)}
              />
            </Box>
            {!isMobile && <ActionButton
              label="Open Selected Invoice"
              disabled={selectedOrderId === null}
              onClick={openSelectedInvoice}
              fixed
            />}
            {!isMobile && <ActionButton
              label="Clear Selection"
              secondary
              disabled={selectedOrderId === null}
              onClick={() => setSelectedOrderId(null)}
              fixed
            />}
          </Box>

          {filteredOrders.length === 0 ? (
            <Text margin={isMobile ? { top: '16px' } : undefined}>No invoices match the current filter.</Text>
          ) : isMobile ? (
            <Box gap="16px" margin={{ top: '16px' }}>
              {filteredOrders.map((order) => (
                <Box key={order.id} border={{ color: ui.line }} pad="12px" gap="8px" background={order.has_changes ? HIGHLIGHT_BACKGROUND : 'white'} style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <Text weight="bold">Order {order.id} · {order.invoice_number ?? 'No invoice number'}</Text>
                  {order.has_changes && <Text size="small" color={ui.accent}>Updated</Text>}
                  <Text size="small">Status: {order.order_status}</Text>
                  <Text size="small">Tracking: {order.tracking_info || '—'}</Text>
                  <Text size="small">Total: £{Number(order.grand_total).toFixed(2)}</Text>
                  <Text size="small">Date: {new Date(order.placed_at).toLocaleDateString()}</Text>
                  <ActionButton label={`View invoice ${order.invoice_number ?? order.id}`} secondary onClick={() => onOpenInvoice(String(order.invoice_id ?? order.id))} />
                </Box>
              ))}
            </Box>
          ) : (
            <Box border={{ color: ui.line }} overflow="auto" style={{ maxHeight: tableMaxHeight }}>
              <table
                style={{
                  width: '100%',
                  minWidth: '800px',
                  borderCollapse: 'collapse',
                  fontSize: '0.9rem',
                }}
              >
                <thead>
                  <tr style={{ background: ui.page, borderBottom: `1px solid ${ui.line}` }}>
                    {['Order', 'Invoice', ...(showCustomer ? ['Customer', 'Email'] : []), 'Status', 'Tracking', 'Total', 'Date'].map((heading) => (
                      <th key={heading} style={headingStyle}>{heading}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => {
                    const isSelected = selectedOrderId === order.id;
                    return (
                      <tr
                        key={order.id}
                        onClick={() =>
                          setSelectedOrderId((current) =>
                            current === order.id ? null : order.id
                          )
                        }
                        style={{
                          background: isSelected ? ui.sand : order.has_changes ? HIGHLIGHT_BACKGROUND : 'transparent',
                          cursor: 'pointer',
                          borderBottom: `1px solid ${ui.line}`,
                          transition: 'background-color 0.15s ease',
                        }}
                        onMouseEnter={(event) => {
                          if (!isSelected) {
                            event.currentTarget.style.background = ui.page;
                          }
                        }}
                        onMouseLeave={(event) => {
                          if (!isSelected) {
                            event.currentTarget.style.background = order.has_changes ? HIGHLIGHT_BACKGROUND : 'transparent';
                          }
                        }}
                      >
                        <td style={cellStyle}>{order.id}</td>
                        <td style={cellStyle}>
                          {order.invoice_number ?? '—'}
                          {order.has_changes && (
                            <span
                              style={{
                                marginLeft: 8,
                                padding: '2px 8px',
                                background: ui.accent,
                                color: '#fff',
                                fontSize: 10,
                                fontWeight: 700,
                                letterSpacing: '0.1em',
                                textTransform: 'uppercase',
                              }}
                            >
                              {showCustomer ? 'New' : 'Updated'}
                            </span>
                          )}
                        </td>
                        {showCustomer && (
                          <>
                            <td style={cellStyle}>{order.customer_name || order.customer_email || `User ${order.user_id}`}</td>
                            <td style={cellStyle}>{order.customer_email || '—'}</td>
                          </>
                        )}
                        <td style={cellStyle}>{order.order_status}</td>
                        <td style={cellStyle}>{order.tracking_info || '—'}</td>
                        <td style={cellStyle}>£{Number(order.grand_total).toFixed(2)}</td>
                        <td style={cellStyle}>
                          {new Date(order.placed_at).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Box>
          )}
        </>
      )}
    </Box>
  );
}

export default InvoiceHistory;
