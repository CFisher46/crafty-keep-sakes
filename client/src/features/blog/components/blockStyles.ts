import { ui } from '../../../helpers/theme';
import { ImageSize } from '../types';

// Typography - consistent with ActionButton and site-wide usage
export const typographyStyles = {
  label: {
    fontSize: '11px',
    fontWeight: 600,
    letterSpacing: '0.12em',
    textTransform: 'uppercase' as const,
    color: ui.ink,
  },
  fieldLabel: {
    fontSize: '12px',
    fontWeight: 500,
    letterSpacing: '0.08em',
    color: ui.ink,
  },
  meta: {
    fontSize: '11px',
    fontWeight: 500,
    letterSpacing: '0.14em',
    textTransform: 'uppercase' as const,
    color: ui.muted,
  },
  body: {
    fontSize: '14px',
    fontWeight: 400,
    lineHeight: 1.6,
    color: ui.ink,
  },
  small: {
    fontSize: '12px',
    fontWeight: 400,
    color: ui.muted,
  },
};

// Container and layout styles
export const blockEditorContainerStyle = {
  border: `1px solid ${ui.line}`,
  padding: 'medium' as const,
  marginBottom: 'medium' as const,
  borderRadius: '2px',
  backgroundColor: 'white',
};

// Button styling - using site color scheme (ink, accent, sand)
export const layoutButtonStyle = (isActive: boolean) => ({
  backgroundColor: isActive ? ui.ink : ui.sand,
  color: isActive ? 'white' : ui.ink,
  border: `1px solid ${ui.line}`,
  borderRadius: '2px',
  cursor: 'pointer' as const,
  flex: '1 1 auto',
  minWidth: '80px',
  padding: '8px 12px',
  fontWeight: 600,
  fontSize: '11px',
  letterSpacing: '0.08em',
  textTransform: 'uppercase' as const,
  transition: 'all 0.15s ease',
  '&:hover': {
    backgroundColor: isActive ? ui.inkHover : ui.line,
  },
});

// Image sizing
export const getSizeClasses = (size: ImageSize): { width: string; height: string } => {
  const sizeMap: Record<ImageSize, { width: string; height: string }> = {
    small: { width: '200px', height: 'auto' },
    medium: { width: '320px', height: 'auto' },
    large: { width: '500px', height: 'auto' },
  };
  return sizeMap[size];
};

// Layout helpers
export const floatContainerStyle = {
  display: 'flow-root' as const,
  marginTop: '0',
  marginBottom: '16px',
};

export const getFloatDivStyle = (layout: 'left' | 'right') => ({
  float: layout as 'left' | 'right',
  marginRight: layout === 'left' ? '16px' : '0',
  marginLeft: layout === 'right' ? '16px' : '0',
  maxWidth: '45%',
});

// Content styling
export const imageBorderRadius = '2px';

export const quoteBoxStyle = {
  borderLeft: `4px solid ${ui.accent}`,
  paddingLeft: '16px',
  marginTop: '16px',
  marginBottom: '16px',
  backgroundColor: ui.sand,
  borderRadius: '2px',
};

// Delete button styling
export const deleteButtonStyle = {
  color: '#d9534f',
  fontWeight: 600,
  fontSize: '12px',
  cursor: 'pointer' as const,
  transition: 'color 0.15s ease',
  '&:hover': {
    color: '#c9302c',
  },
};

// Link styling
export const linkStyle = {
  display: 'inline-block' as const,
  color: ui.accent,
  textDecoration: 'underline',
  fontSize: '12px',
  fontWeight: 500,
  letterSpacing: '0.08em',
  cursor: 'pointer' as const,
  transition: 'color 0.15s ease',
  '&:hover': {
    color: ui.inkHover,
  },
};

