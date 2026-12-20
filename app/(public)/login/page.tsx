import type { Metadata } from 'next';
import LoginForm from '@/screens/Login';

export const metadata: Metadata = { title: 'Entrar' };

export default function LoginPage() {
  return <LoginForm />;
}
