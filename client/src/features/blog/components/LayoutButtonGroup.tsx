import React from 'react';
import { Box, Button } from 'grommet';
import { typographyStyles, layoutButtonStyle } from './blockStyles';

interface LayoutButtonGroupProps {
  options: Array<{ label: string; value: string }>;
  currentValue: string;
  onChange: (value: string) => void;
  label: string;
}

export const LayoutButtonGroup: React.FC<LayoutButtonGroupProps> = ({
  options,
  currentValue,
  onChange,
  label,
}) => (
  <Box gap="small">
    <span style={typographyStyles.fieldLabel}>{label}</span>
    <Box direction="row" gap="small" wrap>
      {options.map((option) => (
        <Button
          key={option.value}
          plain
          label={option.label}
          onClick={() => onChange(option.value)}
          style={layoutButtonStyle(currentValue === option.value)}
        />
      ))}
    </Box>
  </Box>
);
