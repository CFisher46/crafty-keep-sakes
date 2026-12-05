import { render, screen, fireEvent } from '@testing-library/react';
import { BlockAdder } from './BlockAdder';
import { ContentBlock } from '../types';

describe('BlockAdder', () => {
  it('renders add block button initially', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    expect(screen.getByRole('button', { name: /Add Content Block/i })).toBeInTheDocument();
  });

  it('shows block type options when button is clicked', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    const addButton = screen.getByRole('button', { name: /Add Content Block/i });
    fireEvent.click(addButton);

    expect(screen.getByText('Select a block type:')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Paragraph/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Image/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Quote/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Divider/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Gallery/i })).toBeInTheDocument();
  });

  it('calls onAddBlock with paragraph block when paragraph is clicked', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    fireEvent.click(screen.getByRole('button', { name: /Add Content Block/i }));
    fireEvent.click(screen.getByRole('button', { name: /Paragraph/i }));

    expect(mockOnAddBlock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'paragraph',
        text: '',
      })
    );
  });

  it('calls onAddBlock with image block when image is clicked', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    fireEvent.click(screen.getByRole('button', { name: /Add Content Block/i }));
    fireEvent.click(screen.getByRole('button', { name: /Image/i }));

    expect(mockOnAddBlock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'image',
        imageIndex: 0,
        layout: 'center',
        size: 'medium',
      })
    );
  });

  it('calls onAddBlock with quote block when quote is clicked', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    fireEvent.click(screen.getByRole('button', { name: /Add Content Block/i }));
    fireEvent.click(screen.getByRole('button', { name: /Quote/i }));

    expect(mockOnAddBlock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'quote',
        text: '',
      })
    );
  });

  it('calls onAddBlock with divider block when divider is clicked', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    fireEvent.click(screen.getByRole('button', { name: /Add Content Block/i }));
    fireEvent.click(screen.getByRole('button', { name: /Divider/i }));

    expect(mockOnAddBlock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'divider',
      })
    );
  });

  it('calls onAddBlock with gallery block when gallery is clicked', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    fireEvent.click(screen.getByRole('button', { name: /Add Content Block/i }));
    fireEvent.click(screen.getByRole('button', { name: /Gallery/i }));

    expect(mockOnAddBlock).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'gallery',
        imageIndexes: [],
      })
    );
  });

  it('closes menu after adding a block', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    fireEvent.click(screen.getByRole('button', { name: /Add Content Block/i }));
    fireEvent.click(screen.getByRole('button', { name: /Paragraph/i }));

    expect(screen.queryByText('Select a block type:')).not.toBeInTheDocument();
  });

  it('closes menu when cancel is clicked', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    fireEvent.click(screen.getByRole('button', { name: /Add Content Block/i }));
    expect(screen.getByText('Select a block type:')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Cancel/i }));

    expect(screen.queryByText('Select a block type:')).not.toBeInTheDocument();
    expect(mockOnAddBlock).not.toHaveBeenCalled();
  });

  it('generates unique block ids', () => {
    const mockOnAddBlock = jest.fn();
    render(<BlockAdder onAddBlock={mockOnAddBlock} />);

    fireEvent.click(screen.getByRole('button', { name: /Add Content Block/i }));
    fireEvent.click(screen.getByRole('button', { name: /Paragraph/i }));
    const firstBlock = mockOnAddBlock.mock.calls[0][0];

    fireEvent.click(screen.getByRole('button', { name: /Add Content Block/i }));
    fireEvent.click(screen.getByRole('button', { name: /Paragraph/i }));
    const secondBlock = mockOnAddBlock.mock.calls[1][0];

    expect(firstBlock.id).not.toBe(secondBlock.id);
  });
});
