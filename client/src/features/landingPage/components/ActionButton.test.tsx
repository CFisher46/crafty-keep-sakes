import { fireEvent, render, screen } from '@testing-library/react';
import ActionButton from './ActionButton';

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
