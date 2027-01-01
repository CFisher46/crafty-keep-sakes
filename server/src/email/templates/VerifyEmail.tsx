import { Text } from '@react-email/text';
import EmailLayout from '../components/EmailLayout';
import EmailHeader from '../components/EmailHeader';
import EmailFooter from '../components/EmailFooter';
import EmailButton from '../components/EmailButton';

interface VerifyEmailProps {
  name: string;
  verificationUrl: string;
}

const colors = {
  muted: '#6F675F',
};

export default function VerifyEmail({
  name,
  verificationUrl
}: VerifyEmailProps) {
  return (
    <EmailLayout preview="Verify your Crafty Keepsakes account">
          <EmailHeader />
          <Text>Hi {name},</Text>
          <Text>
            Thanks for creating an account with us. Before you can get started, please verify your email address.
          </Text>

          <EmailButton href={verificationUrl}>
            Verify my email
          </EmailButton>

          <Text>This link will expire in 24 hours. If the button does not work, copy and paste this link:</Text>
          <Text style={{ color: colors.muted, fontSize: '12px', wordBreak: 'break-all' }}>{verificationUrl}</Text>
          <EmailFooter />
    </EmailLayout>
  );
}