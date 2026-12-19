import React, { useContext, useState } from 'react';
import { Button, ResponsiveContext } from 'grommet';
import { ui } from '../../../helpers/theme';

interface ActionButtonProps {
  label: string;
  onClick: () => void;
  secondary?: boolean;
  disabled?: boolean;
  fixed?: boolean;
  compact?: boolean;
  type?: 'button' | 'submit';
  'aria-expanded'?: boolean;
  'aria-controls'?: string;
}

export const ActionButton: React.FC<ActionButtonProps> = ({ label, onClick, secondary, disabled, fixed, compact, type, 'aria-expanded': expanded, 'aria-controls': controls }) => {
  const [hovered, setHovered] = useState(false);
  const isMobile = useContext(ResponsiveContext) === 'small';

  const primary = {
    background: hovered ? ui.inkHover : ui.ink,
    color: 'white',
    border: `1px solid ${hovered ? ui.inkHover : ui.ink}`,
  };
  const outline = {
    background: hovered ? ui.ink : 'transparent',
    color: hovered ? 'white' : ui.ink,
    border: `1px solid ${ui.ink}`,
  };

  return (
    <Button
      plain
      label={label}
      type={type}
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onClick}
      disabled={disabled}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        flex: fixed || compact ? '0 0 auto' : '1 1 0',
        minWidth: compact ? 0 : fixed ? 'min(130px, 100%)' : 'min(120px, 100%)',
        maxWidth: '100%',
        whiteSpace: 'normal',
        overflowWrap: 'anywhere',
        minHeight: compact && !isMobile ? '36px' : '44px',
        padding: isMobile ? '10px 12px' : compact ? '6px 8px' : '10px 20px',
        lineHeight: 1.3,
        borderRadius: '2px',
        fontSize: compact ? '11px' : '12px',
        fontWeight: 600,
        letterSpacing: compact ? '0.06em' : isMobile ? '0.08em' : '0.12em',
        textTransform: 'uppercase',
        textAlign: 'center',
        transition: 'all 0.2s ease',
        opacity: disabled ? 0.5 : 1,
        ...(secondary ? outline : primary),
      }}
    />
  );
};

export default ActionButton;
