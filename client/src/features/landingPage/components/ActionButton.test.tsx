import { fireEvent, render, screen } from '@testing-library/react';
import ActionButton from './ActionButton';
import { ResponsiveContext } from 'grommet';

it.each([false, true])('allows a long label to wrap in a constrained button (compact: %s)', (compact) => {
  const onClick = jest.fn();
  render(<ActionButton label="Personalised keepsake collection" compact={compact} onClick={onClick} />);

  const button = screen.getByRole('button', { name: 'Personalised keepsake collection' });
  expect(button).toHaveStyle({
    whiteSpace: 'normal',
    overflowWrap: 'anywhere',
    maxWidth: '100%',
  });

  expect(button.style.height).toBe('');
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
});

it('keeps compact mobile actions touch-sized without changing desktop sizing', () => {
  const { rerender } = render(
    <ResponsiveContext.Provider value="small">
      <ActionButton label="Details" compact onClick={jest.fn()} />
    </ResponsiveContext.Provider>
  );
  expect(screen.getByRole('button', { name: 'Details' })).toHaveStyle({ minHeight: '44px', padding: '10px 12px' });

  rerender(
    <ResponsiveContext.Provider value="large">
      <ActionButton label="Details" compact onClick={jest.fn()} />
    </ResponsiveContext.Provider>
  );
  expect(screen.getByRole('button', { name: 'Details' })).toHaveStyle({ minHeight: '36px', padding: '6px 8px' });
});
