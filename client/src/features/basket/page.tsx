import { Box, Text, Layer, TextInput, ResponsiveContext } from "grommet";
import { useContext, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../store";
import {
  addItemToBasket,
  clearBasket,
  hydrateBasketFromServer,
  removeItemFromBasket,
} from "../../store/basket/basketSlice";
import {
  checkoutBasket,
  fetchBasket,
  removeBasketItem,
  updateBasketItem,
} from "../../store/basket/basketThunks";
import type { DeliveryAddress } from "../../types";
import { ui } from "../../helpers/theme";
import { ActionButton } from "../landingPage/components/ActionButton";
import { notifyNotificationsChanged } from "../notifications/events";
import QuantityInput from "../../components/quantity-input/quantity-input";
import { parseQuantity } from "../../helpers/quantity";
import { calculateDelivery } from "../../helpers/delivery";

const isCompleteDeliveryAddress = (
  address: Partial<DeliveryAddress> | null | undefined
) =>
  Boolean(
    address?.address_line1?.trim() &&
      address?.town?.trim() &&
      address?.postcode?.trim()
  );

function Basket() {
  const isMobile = useContext(ResponsiveContext) === 'small';
  const dispatch = useDispatch<any>();
  const { items, totalItems } = useSelector((state: RootState) => state.basket);
  const isLoggedIn = useSelector((state: RootState) => state.auth.isLoggedIn);
  const authUser = useSelector((state: RootState) => state.auth.user);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);
  const [checkoutAddressError, setCheckoutAddressError] = useState<string | null>(null);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [quantityDrafts, setQuantityDrafts] = useState<Record<string, string>>({});
  const [pendingQuantities, setPendingQuantities] = useState<Record<string, boolean>>({});
  const [quantityError, setQuantityError] = useState<string | null>(null);
  const emptyAddress = useMemo<DeliveryAddress>(
    () => ({
      address_line1: '',
      address_line2: '',
      address_line3: '',
      town: '',
      county: '',
      postcode: '',
    }),
    []
  );
  const [deliveryAddress, setDeliveryAddress] = useState<DeliveryAddress>(emptyAddress);

  useEffect(() => {
    if (!authUser) {
      setDeliveryAddress(emptyAddress);
      return;
    }

    setDeliveryAddress({
      address_line1: authUser.address_line1 || '',
      address_line2: authUser.address_line2 || '',
      address_line3: authUser.address_line3 || '',
      town: authUser.town || '',
      county: authUser.county || '',
      postcode: authUser.postcode || '',
    });
  }, [authUser, emptyAddress]);

  useEffect(() => {
    if (!isLoggedIn) {
      return;
    }

    const loadBasket = async () => {
      const result = await dispatch(fetchBasket());
      if (fetchBasket.fulfilled.match(result)) {
        dispatch(hydrateBasketFromServer(result.payload));
      }
    };

    loadBasket();
  }, [dispatch, isLoggedIn]);

  const displayedQuantity = (id: string, quantity: number) =>
    parseQuantity(quantityDrafts[id] ?? String(quantity)) ?? quantity;
  const hasUncommittedQuantity = items.some((item) => {
    const draft = quantityDrafts[item.id];
    return draft !== undefined && parseQuantity(draft) !== item.quantity;
  });
  const quantityBusy = Object.values(pendingQuantities).some(Boolean);
  const totalPrice = items.reduce(
    (sum, item) => sum + displayedQuantity(item.id, item.quantity) * item.price,
    0
  );
  const deliveryFee = calculateDelivery(items.map((item) => ({
    delivery_tier: item.delivery_tier,
    quantity: displayedQuantity(item.id, item.quantity),
  })));
  const displayedTotalItems = items.reduce(
    (sum, item) => sum + displayedQuantity(item.id, item.quantity),
    0
  );

  const clearQuantityDraft = (itemId: string) => {
    setQuantityDrafts((current) => {
      const next = { ...current };
      delete next[itemId];
      return next;
    });
  };

  const setBasketQuantity = async (itemId: string, quantity: number) => {
    const existingItem = items.find((item) => item.id === itemId);
    if (!existingItem || pendingQuantities[itemId]) return;

    if (quantity === existingItem.quantity) {
      clearQuantityDraft(itemId);
      return;
    }

    setQuantityError(null);

    if (!isLoggedIn) {
      dispatch(addItemToBasket({ ...existingItem, quantity: quantity - existingItem.quantity }));
      clearQuantityDraft(itemId);
      return;
    }

    setPendingQuantities((current) => ({ ...current, [itemId]: true }));
    const result = await dispatch(updateBasketItem({ productId: itemId, quantity }));
    if (updateBasketItem.fulfilled.match(result)) {
      dispatch(addItemToBasket({ ...existingItem, quantity: quantity - existingItem.quantity }));
      clearQuantityDraft(itemId);
    } else {
      clearQuantityDraft(itemId);
      setQuantityError(`Unable to update the quantity for ${existingItem.product_name}. Please try again.`);
    }
    setPendingQuantities((current) => ({ ...current, [itemId]: false }));
  };

  const handleBasketQuantity = (itemId: string, delta: number) => {
    const item = items.find((entry) => entry.id === itemId);
    if (!item) return;
    const quantity = item.quantity + delta;
    if (quantity <= 0) {
      removeItem(itemId);
    } else if (parseQuantity(String(quantity)) !== null) {
      setBasketQuantity(itemId, quantity);
    }
  };

  const handleCheckout = async () => {
    if (deliveryFee === null || hasUncommittedQuantity || quantityBusy) return;
    if (!isCompleteDeliveryAddress(deliveryAddress)) {
      setCheckoutAddressError('Enter address line 1, town and postcode to continue.');
      return;
    }

    setCheckoutAddressError(null);
    const resultAction = await dispatch(checkoutBasket({ deliveryAddress, expectedDeliveryFee: deliveryFee }));

    if (checkoutBasket.fulfilled.match(resultAction)) {
      const payload = resultAction.payload as {
        invoice_id?: number;
        invoice_number?: string;
        payment_url?: string | null;
        payment_error?: boolean;
      };

      dispatch(clearBasket());
      setQuantityDrafts({});
      notifyNotificationsChanged();
      localStorage.removeItem('basket');
      setInvoiceId(String(payload.invoice_id ?? payload.invoice_number ?? 'N/A'));
      setCheckoutMessage(
        payload.payment_error
          ? `Invoice ${payload.invoice_number ?? 'N/A'} has been created, but we could not start the payment. You can pay from My invoices.`
          : `Checkout successful! Invoice ${payload.invoice_number ?? 'N/A'} has been created.`
      );
      setShowCheckoutModal(false);
      if (payload.payment_url) {
        // Hand over to the payment page; the basket is already cleared and the order is pending until paid
        window.location.assign(payload.payment_url);
        return;
      }
      const refreshed = await dispatch(fetchBasket());
      if (fetchBasket.fulfilled.match(refreshed)) {
        dispatch(hydrateBasketFromServer(refreshed.payload));
      }
      return;
    }

    setInvoiceId(null);
    setCheckoutMessage(typeof resultAction.payload === 'string' ? resultAction.payload : 'Checkout failed. Please try again.');
    setShowCheckoutModal(false);
  };

  const handleCheckoutStart = () => {
    if (hasUncommittedQuantity || quantityBusy || deliveryFee === null) return;
    if (!authUser) {
      setCheckoutMessage('Please log in before checking out.');
      return;
    }

    setCheckoutAddressError(null);
    setShowCheckoutModal(true);
  };

  const updateDeliveryField = (field: keyof DeliveryAddress, value: string) => {
    setDeliveryAddress((current) => ({ ...current, [field]: value }));
    setCheckoutAddressError(null);
  };

  const removeItem = async (itemId: string) => {
    if (pendingQuantities[itemId]) return;
    setQuantityError(null);
    if (isLoggedIn) {
      setPendingQuantities((current) => ({ ...current, [itemId]: true }));
      const result = await dispatch(removeBasketItem(itemId));
      setPendingQuantities((current) => ({ ...current, [itemId]: false }));
      if (!removeBasketItem.fulfilled.match(result)) {
        setQuantityError('Unable to remove this item from your basket. Please try again.');
        return;
      }
    }
    dispatch(removeItemFromBasket(itemId));
    clearQuantityDraft(itemId);
  };

  const inputStyle = { borderRadius: 0, fontWeight: 400, ...(isMobile ? { minHeight: 44, fontSize: 16 } : {}) };
  const stepperStyle: React.CSSProperties = {
    width: isMobile ? 44 : 32,
    height: isMobile ? 44 : 32,
    border: `1px solid ${ui.line}`,
    background: 'transparent',
    color: ui.ink,
    fontSize: 16,
    cursor: 'pointer',
  };

  return (
    <Box pad={{ vertical: 'medium' }} gap="medium" width={{ width: '100%', max: '1100px' }} margin="0 auto">
      {showCheckoutModal && (
        <Layer
          position="center"
          onEsc={() => setShowCheckoutModal(false)}
          onClickOutside={() => setShowCheckoutModal(false)}
          modal
          responsive={false}
          style={{ borderRadius: 0 }}
        >
          <Box pad="medium" gap="small" background="white" style={{ width: 'min(100vw, 560px)', maxHeight: '90dvh', overflowY: 'auto' }}>
            <Text as="h2" margin="none" style={{ fontFamily: ui.serif, fontSize: 'var(--mobile-section-title-size, 26px)', fontWeight: 400, color: ui.ink }}>
              Delivery address
            </Text>
            <Text size="small" style={{ color: ui.muted }}>
              Choose the delivery address to store on the invoice or update it before checkout.
            </Text>
            {!isCompleteDeliveryAddress({
              address_line1: authUser?.address_line1,
              town: authUser?.town,
              postcode: authUser?.postcode,
            }) && (
              <Text size="small" role="status" style={{ color: ui.muted }}>
                Your profile has no complete delivery address. Enter one here or update it in your profile.
              </Text>
            )}
            <Box alignSelf="start">
              <ActionButton
                label="Use saved delivery address"
                secondary
                onClick={() => {
                  if (authUser) {
                    setDeliveryAddress({
                      address_line1: authUser.address_line1 || '',
                      address_line2: authUser.address_line2 || '',
                      address_line3: authUser.address_line3 || '',
                      town: authUser.town || '',
                      county: authUser.county || '',
                      postcode: authUser.postcode || '',
                    });
                  }
                  setCheckoutAddressError(null);
                }}
              />
            </Box>
            <TextInput
              style={inputStyle}
              value={deliveryAddress.address_line1}
              onChange={(event) => updateDeliveryField('address_line1', event.target.value)}
              placeholder="Address line 1"
            />
            <TextInput
              style={inputStyle}
              value={deliveryAddress.address_line2}
              onChange={(event) => updateDeliveryField('address_line2', event.target.value)}
              placeholder="Address line 2"
            />
            <TextInput
              style={inputStyle}
              value={deliveryAddress.address_line3}
              onChange={(event) => updateDeliveryField('address_line3', event.target.value)}
              placeholder="Address line 3"
            />
            <Box direction={isMobile ? 'column' : 'row'} gap="small">
              <TextInput
                style={inputStyle}
                value={deliveryAddress.town}
                onChange={(event) => updateDeliveryField('town', event.target.value)}
                placeholder="Town"
              />
              <TextInput
                style={inputStyle}
                value={deliveryAddress.county}
                onChange={(event) => updateDeliveryField('county', event.target.value)}
                placeholder="County"
              />
            </Box>
            <TextInput
              style={inputStyle}
              value={deliveryAddress.postcode}
              onChange={(event) => updateDeliveryField('postcode', event.target.value)}
              placeholder="Postcode"
            />
            {checkoutAddressError && (
              <Text role="alert" size="small" style={{ color: ui.ink }}>
                {checkoutAddressError}
              </Text>
            )}
            <Box direction={isMobile ? 'column' : 'row'} justify="end" gap="small" margin={{ top: 'small' }}>
              <ActionButton label="Cancel" secondary fixed onClick={() => setShowCheckoutModal(false)} />
              <ActionButton label="Confirm checkout" fixed onClick={handleCheckout} />
            </Box>
          </Box>
        </Layer>
      )}

      <Box gap="xxsmall">
        <Text size="small" style={{ letterSpacing: '0.18em', textTransform: 'uppercase', color: ui.muted }}>
          Your order
        </Text>
        <Text as="h1" margin="none" style={{ fontFamily: ui.serif, fontSize: 'var(--mobile-page-title-size, 36px)', fontWeight: 400, color: ui.ink }}>
          Shopping Basket
        </Text>
      </Box>

      {checkoutMessage && (
        <Box pad="small" background={ui.sand} border={{ color: ui.line }}>
          <Text weight="bold" style={{ color: ui.ink }}>{checkoutMessage}</Text>
          {invoiceId && (
            <Text size="small" style={{ color: ui.muted }}>
              Invoice ID: {invoiceId}
            </Text>
          )}
        </Box>
      )}
      {quantityError && <Text role="alert" color="status-critical">{quantityError}</Text>}

      {items.length === 0 ? (
        <Box pad="large" background="white" border={{ color: ui.line }} align="center">
          <Text style={{ color: ui.muted }}>Your basket is empty.</Text>
        </Box>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'minmax(0, 1fr)' : 'repeat(3, minmax(0, 1fr))', gap: 24, alignItems: 'start' }}>
          <div style={{ gridColumn: isMobile ? 'auto' : 'span 2', minWidth: 0 }}>
            <Box background="white" border={{ color: ui.line }} pad={{ horizontal: 'medium' }}>
              {items.map((item, index) => (
                <Box
                  key={item.id}
                  direction="row"
                  align="center"
                  gap="medium"
                  wrap
                  pad={{ vertical: 'medium' }}
                  border={index === 0 ? undefined : { side: 'top', color: ui.line }}
                >
                  <Box width="88px" height="88px" flex={false} overflow="hidden" background={ui.sand}>
                    {item.image ? (
                      <img
                        src={item.image.startsWith('/images/') ? `${(process.env.REACT_APP_API_URL || '').replace(/\/$/, '')}${item.image}` : item.image}
                        alt={item.product_name}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : (
                      <Box fill align="center" justify="center">
                        <Text size="xsmall" style={{ color: ui.muted }}>No Image</Text>
                      </Box>
                    )}
                  </Box>
                  <Box flex gap="xxsmall" style={{ minWidth: 160 }}>
                    <Text style={{ fontFamily: ui.serif, fontSize: isMobile ? '1rem' : '20px', lineHeight: isMobile ? 1.35 : undefined, color: ui.ink, overflowWrap: 'anywhere' }}>{item.product_name}</Text>
                    <Text size="small" style={{ color: ui.muted }}>£{Number(item.price).toFixed(2)}</Text>
                    <Box alignSelf="start">
                      <button
                        type="button"
                        disabled={pendingQuantities[item.id]}
                        onClick={() => removeItem(item.id)}
                        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: ui.muted, textDecoration: 'underline', fontSize: 13 }}
                      >
                        Remove
                      </button>
                    </Box>
                  </Box>
                  <Box direction="row" align="center" gap="small">
                    <button type="button" style={stepperStyle} aria-label="Decrease quantity" disabled={pendingQuantities[item.id] || hasUncommittedQuantity} onClick={() => handleBasketQuantity(item.id, -1)}>-</button>
                    <QuantityInput
                      label={`Quantity for ${item.product_name}`}
                      value={quantityDrafts[item.id] ?? String(item.quantity)}
                      disabled={pendingQuantities[item.id]}
                      onChange={(value) => setQuantityDrafts((current) => ({ ...current, [item.id]: value }))}
                      onBlur={() => {
                        const quantity = parseQuantity(quantityDrafts[item.id] ?? String(item.quantity));
                        if (quantity !== null) setBasketQuantity(item.id, quantity);
                      }}
                    />
                    <button type="button" style={stepperStyle} aria-label="Increase quantity" disabled={pendingQuantities[item.id] || hasUncommittedQuantity} onClick={() => handleBasketQuantity(item.id, 1)}>+</button>
                  </Box>
                  <Box width="90px" align="end">
                    <Text weight="bold" style={{ color: ui.ink }}>
                      £{(displayedQuantity(item.id, item.quantity) * Number(item.price)).toFixed(2)}
                    </Text>
                  </Box>
                </Box>
              ))}
            </Box>
          </div>

          <Box background="white" border={{ color: ui.line }} pad="medium" gap="medium" style={isMobile ? undefined : { position: 'sticky', top: 16 }}>
            <Text as="h2" margin="none" style={{ fontFamily: ui.serif, fontSize: '22px', fontWeight: 400, color: ui.ink }}>
              Order summary
            </Text>
            <Text style={{ color: ui.muted }}>{displayedTotalItems} {displayedTotalItems === 1 ? 'item' : 'items'}</Text>
            <Text>Subtotal: £{totalPrice.toFixed(2)}</Text>
            <Text>Delivery: {deliveryFee === null ? 'Unavailable' : `£${deliveryFee.toFixed(2)}`}</Text>
            <Box border={{ side: 'top', color: ui.line }} pad={{ top: 'medium' }}>
              <Text weight="bold" size="large" style={{ color: ui.ink, ...(isMobile ? { fontSize: '1.125rem', lineHeight: 1.4 } : {}) }}>
                {deliveryFee === null ? 'Total Price: Unavailable' : `Total Price: £${(totalPrice + deliveryFee).toFixed(2)}`}
              </Text>
            </Box>
            {deliveryFee === null && (
              <Text size="small" role="status">
                Delivery is unavailable for one or more items. Remove and add them again, or contact us for help.
              </Text>
            )}
            {(hasUncommittedQuantity || quantityBusy) && (
              <Text size="small" role="status">
                {quantityBusy ? 'Updating basket quantity...' : 'Enter a valid quantity and leave the field to update your basket.'}
              </Text>
            )}
            {isMobile && !isLoggedIn && (
              <Text size="small" style={{ color: ui.muted }}>
                Please sign in or register before checking out.
              </Text>
            )}
            <ActionButton label="Checkout" onClick={handleCheckoutStart} disabled={totalItems === 0 || hasUncommittedQuantity || quantityBusy || deliveryFee === null} />
          </Box>
        </div>
      )}
    </Box>
  );
}

export default Basket;
