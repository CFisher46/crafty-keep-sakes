import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import PolicyViewer from './policy-viewer';

let mockDocumentFails = false;
jest.mock('./pdf-worker', () => ({ pdfWorkerSrc: 'worker.js' }));
jest.mock('react-pdf/dist/Page/AnnotationLayer.css', () => ({}), { virtual: true });
jest.mock('react-pdf/dist/Page/TextLayer.css', () => ({}), { virtual: true });
jest.mock('react-pdf', () => {
  const React = require('react');
  return {
    pdfjs: { GlobalWorkerOptions: {} },
    Document: ({ children, onLoadSuccess, onLoadError, error }: {
      children: ReactNode;
      onLoadSuccess: (document: { numPages: number }) => void;
      onLoadError: (error: Error) => void;
      error: ReactNode;
    }) => {
      React.useEffect(() => {
        if (mockDocumentFails) onLoadError(new Error('Invalid PDF'));
        else onLoadSuccess({ numPages: 3 });
      }, [onLoadError, onLoadSuccess]);
      return <div>{mockDocumentFails ? error : children}</div>;
    },
    Page: ({ pageNumber, width }: { pageNumber: number; width: number }) => (
      <div data-testid="page" data-page={pageNumber} data-width={width} />
    ),
  };
});

describe('PolicyViewer', () => {
  beforeEach(() => {
    mockDocumentFails = false;
    jest.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(300);
  });

  afterEach(() => jest.restoreAllMocks());

  it('navigates pages and zooms within the supported limits', () => {
    render(<PolicyViewer contentUrl="blob:policy" title="Terms" />);
    expect(screen.getByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByTestId('page')).toHaveAttribute('data-page', '2');
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(screen.getByText('125%')).toBeInTheDocument();
    expect(screen.getByTestId('page')).toHaveAttribute('data-width', '375');
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    fireEvent.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(screen.getByRole('button', { name: 'Zoom out' })).toBeDisabled();
  });

  it('reports a PDF rendering error and points to the original', () => {
    mockDocumentFails = true;
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<PolicyViewer contentUrl="blob:policy" title="Terms" />);
    expect(screen.getByRole('alert')).toHaveTextContent('open the original PDF');
    expect(error).toHaveBeenCalled();
  });
});
