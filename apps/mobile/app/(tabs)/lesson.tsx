import { StyleSheet, Text, View } from 'react-native';
import { useStartSession } from '@cognilearn/sdk-react-native';

import { SessionButton } from '../../components/SessionButton';
import { theme } from '../../theme';

export default function LessonScreen() {
  const { session, isLoading, startSession } = useStartSession();

  return (
    <View style={styles.container} testID="lesson.screen">
      {session ? (
        <>
          <Text style={styles.title}>{session.lessonTitle}</Text>
          <Text style={styles.subtitle}>
            Step {session.step} / {session.totalSteps}
          </Text>
          <View style={styles.phaseCard}>
            <Text style={styles.phaseLabel}>Phase</Text>
            <Text style={styles.phaseValue}>{session.phase}</Text>
          </View>
          <Text style={styles.body}>
            Lesson flow placeholder. Session state is wired through the SDK orchestrator.
          </Text>
        </>
      ) : (
        <>
          <Text style={styles.title}>No active session</Text>
          <Text style={styles.subtitle}>Start a session from the dashboard to begin learning.</Text>
          <SessionButton
            label="Start session"
            loading={isLoading}
            onPress={() => {
              void startSession();
            }}
            testID="button.lesson.start"
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    color: theme.colors.textSecondary,
    fontSize: 16,
    lineHeight: 24,
  },
  container: {
    backgroundColor: theme.colors.background,
    flex: 1,
    gap: theme.spacing[4],
    paddingHorizontal: theme.spacing.screenPaddingHorizontal,
    paddingVertical: theme.spacing.screenPaddingVertical,
  },
  phaseCard: {
    backgroundColor: theme.colors.primaryMuted,
    borderRadius: theme.radius.card,
    padding: theme.spacing.cardPadding,
  },
  phaseLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    marginBottom: theme.spacing[1],
  },
  phaseValue: {
    color: theme.colors.primary,
    fontSize: 18,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  subtitle: {
    color: theme.colors.textSecondary,
    fontSize: 16,
  },
  title: {
    color: theme.colors.textPrimary,
    fontSize: 24,
    fontWeight: '700',
  },
});
