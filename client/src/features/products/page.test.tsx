import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore, combineReducers } from '@reduxjs/toolkit';
import Shop from './page';
import productsReducer from '../../store/products/productsSlice';
import basketReducer from '../../store/basket/basketSlice';
import authReducer from '../../store/auth/authSlice';
import { ResponsiveContext } from 'grommet';

jest.mock(
  'react-router-dom',
  () => ({
    useLocation: () => ({ search: '' }),
    useNavigate: () => jest.fn(),
  }),
  { virtual: true }
);

const rootReducer = combineReducers({
  products: productsReducer,
  basket: basketReducer,
  auth: authReducer,
});

const buildStore = (preloadedState?: any) =>
  configureStore({
    reducer: rootReducer,
    preloadedState,
  });

const sampleProduct = {
  id: '1',
  category: 'Mugs',
  description: 'A mug',
  price: 10,
  quantity: 5,
  on_sale: false,
  product_name: 'Tea Mug',
  is_live: true,
  sale_percent: 0,
  delivery_tier: 'medium',
  images: [],
};

const emptyProductsState = {
  list: [],
  catalogPriceMin: 0,
  catalogPriceMax: 0,
  selectedProduct: null,
  loading: false,
  error: null,
  createStatus: 'idle',
};

describe('Shop (products page)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('makes product actions visible without hover on small screens', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [sampleProduct] }),
    }) as unknown as typeof fetch;
    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: false, user: null },
    });

    render(
      <Provider store={store}>
        <ResponsiveContext.Provider value="small"><Shop /></ResponsiveContext.Provider>
      </Provider>
    );
    const action = await screen.findByRole('button', { name: 'Add to Basket' });
    expect(action).toBeVisible();
    fireEvent.click(action);
    expect(store.getState().basket.totalItems).toBe(1);
  });

  it('keeps mobile filter actions in the expanded panel and applies a search', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [sampleProduct] }),
    }) as unknown as typeof fetch;
    render(
      <Provider store={buildStore()}>
        <ResponsiveContext.Provider value="small"><Shop /></ResponsiveContext.Provider>
      </Provider>
    );
    await screen.findByText('Tea Mug');
    expect(screen.queryByRole('button', { name: 'Apply Filters' })).not.toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Show Filters' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.change(screen.getByLabelText('Search for a product'), { target: { value: 'Tea Mug' } });
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Hide Filters' })).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Apply Filters' }));
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('product_name=Tea+Mug'), expect.anything()
    ));
    expect(screen.queryByRole('button', { name: 'Apply Filters' })).not.toBeInTheDocument();
  });

  it('shows a loading indicator while the initial fetch is in flight', () => {
    global.fetch = jest.fn(() => new Promise(() => { })) as unknown as typeof fetch;

    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: false, user: null },
    });

    render(
      <Provider store={store}>
        <Shop />
      </Provider>
    );

    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('shows a "no products found" message when the list is empty', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: '[]' }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: false, user: null },
    });

    render(
      <Provider store={store}>
        <Shop />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('No products found.')).toBeInTheDocument();
    });
  });

  it('renders product cards for visible products', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: JSON.stringify([sampleProduct]) }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: false, user: null },
    });

    render(
      <Provider store={store}>
        <Shop />
      </Provider>
    );

    expect(await screen.findByText('Tea Mug')).toBeInTheDocument();
    expect(await screen.findByText('RRP: £10.00')).toBeInTheDocument();
  });

  it('filters out products missing an id or name', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: JSON.stringify([sampleProduct, { ...sampleProduct, id: '', product_name: '' }]),
      }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: false, user: null },
    });

    render(
      <Provider store={store}>
        <Shop />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getAllByText('Tea Mug')).toHaveLength(1);
    });
  });

  it('adds a product to the local basket for guest users', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: JSON.stringify([sampleProduct]) }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: false, user: null },
    });

    render(
      <Provider store={store}>
        <Shop />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Add to Basket')).toBeInTheDocument();
    });

    expect(screen.queryByLabelText('Quantity for Tea Mug')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Add to Basket'));

    expect(store.getState().basket.items).toHaveLength(1);
    expect(store.getState().basket.items[0].product_name).toBe('Tea Mug');
    expect(store.getState().basket.items[0].delivery_tier).toBe('medium');
    expect(store.getState().basket.totalItems).toBe(1);
  });

  it('opens the product details modal when View Details is clicked', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: JSON.stringify([sampleProduct]) }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: false, user: null },
    });

    render(
      <Provider store={store}>
        <Shop />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('View Details')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('View Details'));

    expect(screen.getAllByText('Tea Mug').length).toBeGreaterThan(1);
    expect(screen.getAllByText('Add to Basket')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    });
    expect(screen.getAllByText('Add to Basket')).toHaveLength(1);
  });

  it('adds the product to the basket from the details modal', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: JSON.stringify([sampleProduct]) }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: false, user: null },
    });

    render(
      <Provider store={store}>
        <Shop />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('View Details')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('View Details'));
    fireEvent.change(screen.getByLabelText('Quantity for Tea Mug'), { target: { value: '5' } });
    fireEvent.click(screen.getAllByText('Add to Basket')[1]);

    expect(store.getState().basket.totalItems).toBe(5);

    fireEvent.click(screen.getByRole('button', { name: 'Close' }));

    await waitFor(() => {
      expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument();
    });
  });

  it('adds an item to the server basket for logged-in users', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: JSON.stringify([sampleProduct]) }),
    }) as unknown as typeof fetch;

    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: true, user: { id: '1' } },
    });

    render(
      <Provider store={store}>
        <Shop />
      </Provider>
    );

    await waitFor(() => {
      expect(screen.getByText('Add to Basket')).toBeInTheDocument();
    });

    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      json: async () => ({
        message: 'Basket item added',
        basket_id: 1,
        product_id: 1,
        quantity: 1,
        unit_price: 10,
      }),
    });

    fireEvent.click(screen.getByText('View Details'));
    fireEvent.change(screen.getByLabelText('Quantity for Tea Mug'), { target: { value: '7' } });
    fireEvent.click(screen.getAllByText('Add to Basket')[1]);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/v2/basket/items'),
        expect.objectContaining({ method: 'POST', body: expect.stringContaining('"quantity":7') })
      );
    });
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument());
  });

  it('reports an add failure without updating the local basket', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: JSON.stringify([sampleProduct]) }),
    }) as unknown as typeof fetch;
    const store = buildStore({
      products: emptyProductsState,
      auth: { isLoggedIn: true, user: { id: '1' } },
      basket: { items: [], totalItems: 0 },
    });
    render(<Provider store={store}><Shop /></Provider>);
    await screen.findByText('Add to Basket');
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      json: async () => ({ error: 'Unable to add' }),
    });
    fireEvent.click(screen.getByText('Add to Basket'));
    expect(await screen.findByText(/Unable to add this item/)).toBeInTheDocument();
    expect(store.getState().basket.items).toHaveLength(0);
  });
});
