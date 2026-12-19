import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { Product } from '../../../types';

export default function useProductModal(products: Product[], isMobile: boolean) {
  const [desktopProduct, setDesktopProduct] = useState<Product | null>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state && typeof location.state === 'object' ? location.state : {};
  const mobileId = typeof state.productModalId === 'string' ? state.productModalId : null;
  const selectedProduct = mobileId
    ? products.find((product) => String(product.id) === mobileId) ?? null
    : desktopProduct;

  const openModal = (product: Product) => {
    if (isMobile) {
      navigate(
        { pathname: location.pathname, search: location.search, hash: location.hash },
        { state: { ...state, productModalId: String(product.id) }, preventScrollReset: true }
      );
    } else {
      setDesktopProduct(product);
    }
  };

  const closeModal = () => {
    if (mobileId) navigate(-1);
    else setDesktopProduct(null);
  };

  return { selectedProduct, openModal, closeModal };
}
