import { Layer, Box, ResponsiveContext } from 'grommet';
import { useContext } from 'react';
import ProductModal from '../../features/products/view-details/page';
import type { Product } from '../../types';

function CommonModal({
  title,
  onClose,
  type,
  values,
  onAddToBasket,
  basketError,
}: {
  title: string;
  onClose: () => void;
  type: string;
  values?: any;
  onAddToBasket?: (product: Product, quantity: number) => void;
  basketError?: string | null;
}) {
  const isMobile = useContext(ResponsiveContext) === 'small';
  return (
    <Layer
      modal
      full={isMobile}
      responsive={false}
      aria-label={title}
      style={{ borderRadius: '2px' }}
      onEsc={onClose}
      onClickOutside={onClose}
    >
      <Box
        role="region"
        aria-label={`${title} product details and reviews`}
        tabIndex={0}
        width={isMobile ? '100%' : { max: '1100px', width: '92vw' }}
        height={isMobile ? '100%' : { max: '90vh' }}
        overflow="auto"
      >
        {type === 'viewProducts' && (
          <ProductModal
            title={title}
            values={values}
            onClose={onClose}
            onAddToBasket={onAddToBasket}
            basketError={basketError}
          />
        )}
      </Box>
    </Layer>
  );
}

export default CommonModal;
