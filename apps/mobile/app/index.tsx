import { Redirect } from 'expo-router';

const e2eMode = process.env.EXPO_PUBLIC_E2E === '1';

export default function Index() {
  if (e2eMode) {
    return <Redirect href="/onboarding" />;
  }
  return <Redirect href="/(tabs)" />;
}
