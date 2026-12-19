import React, { useContext } from 'react';
import { Box, ResponsiveContext, Text } from 'grommet';
import { ui } from '../../../helpers/theme';

interface SectionHeadingProps {
  title: string;
  subtitle?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({ title, subtitle }) => {
  const isMobile = useContext(ResponsiveContext) === 'small';
  return (
    <Box gap={isMobile ? '6px' : 'xxsmall'}>
      <Text
        as="h2"
        margin="none"
        style={{ fontFamily: ui.serif, fontSize: 'var(--mobile-section-title-size, 24px)', fontWeight: 400, color: ui.ink }}
      >
        {title}
      </Text>
      {subtitle && (
        <Text size="small" style={{ color: ui.muted }}>
          {subtitle}
        </Text>
      )}
    </Box>
  );
};

export default SectionHeading;
