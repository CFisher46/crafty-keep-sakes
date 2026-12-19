import 'core-js/actual/promise/with-resolvers';
import { useEffect, useRef, useState } from 'react';
import { Box, Button, Text } from 'grommet';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';
import { ui } from '../../helpers/theme';
import { pdfWorkerSrc } from './pdf-worker';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorkerSrc;

const buttonStyle = {
  minWidth: '44px',
  minHeight: '44px',
  padding: '0 10px',
  border: `1px solid ${ui.line}`,
};

function PolicyViewer({ contentUrl, title }: { contentUrl: string; title: string }) {
  const [pageCount, setPageCount] = useState(0);
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [width, setWidth] = useState(0);
  const viewportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;
    const updateWidth = () => setWidth(viewport.clientWidth);
    updateWidth();
    window.addEventListener('resize', updateWidth);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateWidth);
    observer?.observe(viewport);
    return () => {
      window.removeEventListener('resize', updateWidth);
      observer?.disconnect();
    };
  }, []);

  const changePage = (nextPage: number) => {
    setPage(nextPage);
    if (viewportRef.current) viewportRef.current.scrollTop = 0;
  };
  const reportError = (error: Error) => console.error('Unable to render policy PDF:', error);
  const errorMessage = <Text role="alert" color="status-critical" margin="small">Unable to display this policy. Use the link below to open the original PDF.</Text>;

  return (
    <Box style={{ minHeight: 0, flex: '1 1 auto' }}>
      <Box direction="row" gap="xsmall" wrap align="center" pad="xsmall" background="white">
        <Box direction="row" gap="xsmall" align="center">
          <Button plain label="Previous" a11yTitle="Previous page" disabled={page <= 1 || !pageCount} onClick={() => changePage(page - 1)} style={buttonStyle} />
          <Text size="small" aria-live="polite">Page {pageCount ? page : 0} of {pageCount}</Text>
          <Button plain label="Next" a11yTitle="Next page" disabled={!pageCount || page >= pageCount} onClick={() => changePage(page + 1)} style={buttonStyle} />
        </Box>
        <Box direction="row" gap="xsmall" align="center">
          <Button plain label="−" a11yTitle="Zoom out" disabled={!pageCount || zoom <= 75} onClick={() => setZoom(zoom - 25)} style={buttonStyle} />
          <Text size="small" aria-live="polite">{zoom}%</Text>
          <Button plain label="+" a11yTitle="Zoom in" disabled={!pageCount || zoom >= 200} onClick={() => setZoom(zoom + 25)} style={buttonStyle} />
        </Box>
      </Box>
      <div ref={viewportRef} role="region" aria-label={`${title} PDF`} tabIndex={0} style={{ overflow: 'auto', minHeight: 0, flex: '1 1 auto' }}>
        <Document
          file={contentUrl}
          onLoadSuccess={({ numPages }) => setPageCount(numPages)}
          onLoadError={reportError}
          loading={<Text role="status" margin="small">Loading policy...</Text>}
          error={errorMessage}
        >
          {width > 0 && (
            <Page
              pageNumber={page}
              width={width * zoom / 100}
              onLoadError={reportError}
              onRenderError={reportError}
              loading={<Text role="status" margin="small">Loading page...</Text>}
              error={errorMessage}
            />
          )}
        </Document>
      </div>
    </Box>
  );
}

export default PolicyViewer;
