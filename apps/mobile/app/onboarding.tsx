import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { SessionButton } from '../components/SessionButton';
import { theme } from '../theme';

export default function OnboardingScreen() {
  return (
    <View style={styles.container} testID="onboarding.screen">
      <Text style={styles.step}>●○○○○</Text>
      <View style={styles.illustration}>
        <Text style={styles.illustrationText}>CogniLearn OS</Text>
      </View>
      <Text style={styles.title}>Learn at your pace, 100% on your device</Text>
      <View style={styles.bullets}>
        <Text style={styles.bullet}>✓ Total privacy</Text>
        <Text style={styles.bullet}>✓ Works offline</Text>
        <Text style={styles.bullet}>✓ Local AI tutor</Text>
      </View>
      <SessionButton
        label="Get started"
        onPress={() => router.replace('/(tabs)')}
        testID="button.onboarding.start"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  bullet: {
    color: theme.colors.textSecondary,
    fontSize: 16,
  },
  bullets: {
    gap: theme.spacing[2],
    width: '100%',
  },
  container: {
    backgroundColor: theme.colors.background,
    flex: 1,
    gap: theme.spacing.sectionGap,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.screenPaddingHorizontal,
    paddingVertical: theme.spacing.screenPaddingVertical,
  },
  illustration: {
    alignItems: 'center',
    backgroundColor: theme.colors.primaryMuted,
    borderRadius: theme.radius.card,
    height: 180,
    justifyContent: 'center',
  },
  illustrationText: {
    color: theme.colors.primary,
    fontSize: 20,
    fontWeight: '700',
  },
  step: {
    color: theme.colors.textTertiary,
    fontSize: 14,
    letterSpacing: 2,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 24,
    fontWeight: '700',
    lineHeight: 32,
  },
});
