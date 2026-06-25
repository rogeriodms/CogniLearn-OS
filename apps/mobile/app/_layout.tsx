import { Stack } from 'expo-router';
import { CogniLearnProvider } from '@cognilearn/sdk-react-native';

export default function RootLayout() {
  return (
    <CogniLearnProvider
      config={{
        locale: 'pt-PT',
        displayName: 'Maria',
        useBundledEnglishPack: true,
        useSqlCipher: true,
      }}
    >
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </CogniLearnProvider>
  );
}
