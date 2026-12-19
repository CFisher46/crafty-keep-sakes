import { useContext, useEffect, useState } from 'react';
import { Box, Layer, ResponsiveContext, Select, Text, TextInput } from 'grommet';
import { ui } from '../../helpers/theme';
import { ActionButton } from '../landingPage/components/ActionButton';
import type { DeliveryAddress, InvoiceDetails } from '../../types';
import { startPayment } from '../payments/paymentsApi';

interface InvoiceDetailsProps {
  invoice: InvoiceDetails;
  billingAddress: DeliveryAddress;
  userType?: string;
  updateMessage: string | null;
  onClose: () => void;
  onSave: (changes: { status?: string; trackingInfo?: string }) => void;
}

const labelStyle: React.CSSProperties = {
  fontSize: '12px',
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  color: ui.muted,
};

const AddressBlock = ({ title, address }: { title: string; address: DeliveryAddress }) => (
  <Box gap="xxsmall">
    <Text style={labelStyle}>{title}</Text>
    <Text>{address.address_line1 || '—'}</Text>
    {address.address_line2 && <Text>{address.address_line2}</Text>}
    {address.address_line3 && <Text>{address.address_line3}</Text>}
    <Text>{[address.town, address.county].filter(Boolean).join(', ') || '—'}</Text>
    <Text>{address.postcode || '—'}</Text>
  </Box>
);

const Meta = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Box gap="xxsmall">
    <Text style={labelStyle}>{label}</Text>
    <Text style={{ color: ui.ink }}>{children}</Text>
  </Box>
);

function InvoiceDetailsDialog({
  invoice,
  billingAddress,
  userType,
  updateMessage,
  onClose,
  onSave,
}: InvoiceDetailsProps) {
  const isMobile = useContext(ResponsiveContext) === 'small';
  const [pendingStatus, setPendingStatus] = useState(invoice.invoice_status);
  const [trackingInfo, setTrackingInfo] = useState(invoice.tracking_info ?? '');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);

  useEffect(() => {
    setPendingStatus(invoice.invoice_status);
    setTrackingInfo(invoice.tracking_info ?? '');
  }, [invoice.id, invoice.invoice_status, invoice.tracking_info]);

  const isAdmin = userType?.toLowerCase() === 'admin';
  const statusChanged = !!pendingStatus && pendingStatus !== invoice.invoice_status;
  const trackingChanged = trackingInfo !== (invoice.tracking_info ?? '');

  const canPay = !isAdmin && invoice.invoice_status === 'unpaid';

  const handlePay = async () => {
    setPaying(true);
    setPayError(null);
    try {
      const { payment_url } = await startPayment(String(invoice.id));
      window.location.assign(payment_url);
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Could not start payment');
      setPaying(false);
    }
  };

  const handleSave = () => {
    onSave({
      ...(statusChanged ? { status: pendingStatus } : {}),
      ...(trackingChanged ? { trackingInfo } : {}),
    });
  };

  return (
    <Layer position="center" onEsc={onClose} onClickOutside={onClose} modal responsive={false} style={{ borderRadius: 0 }}>
      <Box width={{ width: isMobile ? '100vw' : '100%', max: '760px' }} background="white" style={{ maxHeight: '90vh', overflow: 'auto' }}>
        <Box direction={isMobile ? 'column' : 'row'} justify="between" align="start" pad="medium" gap={isMobile ? '12px' : 'medium'} border={{ side: 'bottom', color: ui.line }} style={isMobile ? { flexShrink: 0 } : undefined}>
          <Box gap="xxsmall">
            <Text style={{ ...labelStyle, letterSpacing: '0.18em' }}>Invoice</Text>
            <Text as="h2" margin="none" style={{ fontFamily: ui.serif, fontSize: 'var(--mobile-section-title-size, 26px)', fontWeight: 400, color: ui.ink }}>
              Invoice id: {invoice.invoice_number}
            </Text>
          </Box>
          <ActionButton label="Close" onClick={onClose} secondary fixed />
        </Box>

        <Box as="section" aria-label="Invoice details" pad="medium" gap={isMobile ? '20px' : 'medium'} style={isMobile ? { flexShrink: 0, minWidth: 0 } : undefined}>
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'repeat(auto-fit, minmax(150px, 1fr))', gap: 16 }}>
            <Meta label="Status">
              <span style={{ background: ui.sand, padding: '3px 10px', fontSize: 13, textTransform: 'capitalize' }}>
                {invoice.invoice_status}
              </span>
            </Meta>
            <Meta label="Issued">{new Date(invoice.issued_at).toLocaleDateString()}</Meta>
            <Meta label="Total due">£{Number(invoice.total_due).toFixed(2)}</Meta>
          </div>

          <Box gap="xxsmall">
            <Text style={labelStyle}>Tracking info</Text>
            {isMobile && !isAdmin ? (
              <Text style={{ overflowWrap: 'anywhere' }}>{trackingInfo || 'No Tracking Available'}</Text>
            ) : (
              <TextInput
                value={trackingInfo}
                placeholder="No Tracking Available"
                disabled={!isAdmin}
                style={{ borderRadius: 0, fontWeight: 400 }}
                onChange={(event) => setTrackingInfo(event.target.value)}
              />
            )}
          </Box>

          {(invoice.delivery_address || billingAddress.address_line1) && (
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16, paddingTop: 16, borderTop: `1px solid ${ui.line}`, ...(isMobile ? { overflowWrap: 'anywhere' } : {}) }}>
              {invoice.delivery_address && (
                <AddressBlock title="Delivery address" address={invoice.delivery_address} />
              )}
              {billingAddress.address_line1 && (
                <AddressBlock title="Billing address" address={billingAddress} />
              )}
            </div>
          )}

          {invoice.items && invoice.items.length > 0 && (
            <Box gap="xsmall">
              <Text style={labelStyle}>Items</Text>
              {isMobile ? (
                <Box gap="12px">
                  {invoice.items.map((item) => (
                    <Box key={item.id} pad="12px" gap="8px" border={{ color: ui.line }} style={{ overflowWrap: 'anywhere' }}>
                      <Text>{item.description}</Text>
                      <Text size="small">Quantity: {item.quantity} · Unit price: £{Number(item.unit_price).toFixed(2)}</Text>
                      <Text weight="bold">Total: £{Number(item.line_total).toFixed(2)}</Text>
                    </Box>
                  ))}
                </Box>
              ) : <Box border={{ color: ui.line }} overflow="auto">
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                  <thead>
                    <tr style={{ background: ui.page, borderBottom: `1px solid ${ui.line}` }}>
                      {['Description', 'Quantity', 'Unit Price', 'Total'].map((heading, index) => (
                        <th
                          key={heading}
                          style={{
                            ...labelStyle,
                            textAlign: index === 0 ? 'left' : 'right',
                            padding: '10px 12px',
                            fontWeight: 500,
                          }}
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {invoice.items.map((item) => (
                      <tr key={item.id} style={{ borderBottom: `1px solid ${ui.line}` }}>
                        <td style={itemCellStyle}>{item.description}</td>
                        <td style={{ ...itemCellStyle, textAlign: 'right' }}>{item.quantity}</td>
                        <td style={{ ...itemCellStyle, textAlign: 'right' }}>£{Number(item.unit_price).toFixed(2)}</td>
                        <td style={{ ...itemCellStyle, textAlign: 'right' }}>£{Number(item.line_total).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Box>}
            </Box>
          )}

          {canPay && (
            <Box gap="small" pad="medium" background={ui.page} border={{ color: ui.line }}>
              <Text style={labelStyle}>Payment</Text>
              <Text size="small" style={{ color: ui.muted }}>
                This invoice is awaiting payment of £{Number(invoice.total_due).toFixed(2)}.
              </Text>
              <Box direction="row">
                <ActionButton label={paying ? 'Redirecting…' : 'Pay now'} onClick={handlePay} disabled={paying} />
              </Box>
              {payError && (
                <Text role="alert" size="small" color="status-critical">
                  {payError}
                </Text>
              )}
            </Box>
          )}

          {isAdmin && (
            <Box gap="small" pad="medium" background={ui.page} border={{ color: ui.line }}>
              <Text style={labelStyle}>Manage invoice</Text>
              <Select
                options={['unpaid', 'paid', 'void']}
                value={pendingStatus}
                onChange={({ option }) => setPendingStatus(option)}
              />
              <Box direction="row" gap="small" wrap>
                <ActionButton
                  label="Save Changes"
                  disabled={!statusChanged && !trackingChanged}
                  onClick={handleSave}
                />
              </Box>
              {updateMessage && <Text>{updateMessage}</Text>}
            </Box>
          )}
        </Box>
      </Box>
    </Layer>
  );
}

const itemCellStyle: React.CSSProperties = {
  padding: '12px',
  whiteSpace: 'nowrap',
  color: ui.ink,
};

export default InvoiceDetailsDialog;
