import { Button } from '@react-email/button';
import type { ReactNode } from 'react';

export default function EmailButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button
      href={href}
      style={{
        backgroundColor: '#5E7060',
        color: '#ffffff',
        padding: '14px 24px',
        borderRadius: '2px',
        textDecoration: 'none',
        display: 'block',
        textAlign: 'center',
      }}
    >
      {children}
    </Button>
  );
}
