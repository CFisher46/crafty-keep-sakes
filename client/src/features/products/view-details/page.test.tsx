import { render, screen, fireEvent } from '@testing-library/react';
import ProductModal from './page';
import { Product } from '../../../types';

const product = {
  id: 1,
  product_name: 'Tea Mug',
  description: 'A mug',
  price: 10,
  on_sale: false,
  sale_percent: 0,
  category: 'Kitchen',
  images: JSON.stringify(['a.jpg', 'b.jpg', 'c.jpg']),
} as unknown as Product;

describe('ProductModal', () => {
  it('shows a thumbnail per image and swaps the preview when one is clicked', () => {
    render(<ProductModal title="Tea Mug" values={product} />);

    expect(screen.getAllByAltText(/Thumbnail \d of 3 for Tea Mug/)).toHaveLength(3);
    expect(screen.getByRole('heading', { level: 1, name: 'Tea Mug' })).toBeInTheDocument();
    expect(screen.getByAltText('Tea Mug, image 1 of 3')).toHaveAttribute('src', 'a.jpg');

    fireEvent.click(screen.getByRole('button', { name: 'View image 3 of 3 for Tea Mug' }));

    expect(screen.getByAltText('Tea Mug, image 3 of 3')).toHaveAttribute('src', 'c.jpg');
    expect(screen.getByRole('button', { name: 'View image 3 of 3 for Tea Mug' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('hides the thumbnail row when there is only one image', () => {
    render(
      <ProductModal
        title="Tea Mug"
        values={{ ...product, images: JSON.stringify(['a.jpg']) } as unknown as Product}
      />
    );

    expect(screen.queryByAltText(/Thumbnail \d of 1 for Tea Mug/)).not.toBeInTheDocument();
    expect(screen.getByAltText('Tea Mug, image 1 of 1')).toBeInTheDocument();
  });

  it('calls onClose from the X button', () => {
    const onClose = jest.fn();
    render(<ProductModal title="Tea Mug" values={product} onClose={onClose} />);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onAddToBasket with the product', () => {
    const onAddToBasket = jest.fn();
    render(<ProductModal title="Tea Mug" values={product} onAddToBasket={onAddToBasket} />);

    expect(screen.getByLabelText('Quantity for Tea Mug')).toHaveStyle({ textAlign: 'center' });
    fireEvent.click(screen.getByRole('button', { name: 'Add to Basket' }));

    expect(onAddToBasket).toHaveBeenCalledWith(product, 1);
  });

  it('uses the requested quantity and shows the resulting sale total', () => {
    const onAddToBasket = jest.fn();
    render(<ProductModal title="Tea Mug" values={{ ...product, on_sale: true, sale_percent: 20 }} onAddToBasket={onAddToBasket} />);

    fireEvent.change(screen.getByLabelText('Quantity for Tea Mug'), { target: { value: '12' } });
    expect(screen.getByText('Total: £96.00')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Add to Basket' }));
    expect(onAddToBasket).toHaveBeenCalledWith(expect.objectContaining({ id: 1 }), 12);
  });

  it.each(['', '0', '-1', '1.5', '2147483648'])('blocks invalid quantity %s', (value) => {
    const onAddToBasket = jest.fn();
    render(<ProductModal title="Tea Mug" values={product} onAddToBasket={onAddToBasket} />);
    fireEvent.change(screen.getByLabelText('Quantity for Tea Mug'), { target: { value } });
    expect(screen.getByRole('button', { name: 'Add to Basket' })).toBeDisabled();
    expect(onAddToBasket).not.toHaveBeenCalled();
  });
});
