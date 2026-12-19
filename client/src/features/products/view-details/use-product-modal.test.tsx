import { fireEvent, render, screen } from '@testing-library/react';
import type { Product } from '../../../types';
import useProductModal from './use-product-modal';

const mockNavigate = jest.fn();
let mockState: Record<string, unknown> | null = null;
jest.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
  useLocation: () => ({ pathname: '/Shop', search: '?category=Signs', hash: '', state: mockState }),
}), { virtual: true });

const product = { id: '1', product_name: 'Sign' } as Product;

function Example() {
  const { selectedProduct, openModal, closeModal } = useProductModal([product], true);
  return selectedProduct
    ? <button onClick={closeModal}>Close {selectedProduct.product_name}</button>
    : <button onClick={() => openModal(product)}>Open product</button>;
}

it('stores mobile product selection in navigation state and closes with browser back', () => {
  mockState = { existing: 'kept' };
  const { rerender } = render(<Example />);
  fireEvent.click(screen.getByText('Open product'));
  expect(mockNavigate).toHaveBeenCalledWith(
    { pathname: '/Shop', search: '?category=Signs', hash: '' },
    { state: { existing: 'kept', productModalId: '1' }, preventScrollReset: true }
  );
  mockState = { existing: 'kept', productModalId: '1' };
  rerender(<Example />);
  fireEvent.click(screen.getByText('Close Sign'));
  expect(mockNavigate).toHaveBeenCalledWith(-1);
});
