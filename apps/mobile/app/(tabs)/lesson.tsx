import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLessonFlow } from '@cognilearn/sdk-react-native';

import { SessionButton } from '../../components/SessionButton';
import { theme } from '../../theme';

export default function LessonScreen() {
  const {
    session,
    motivationMessage,
    teacherMessage,
    reflectionMessage,
    isLoading,
    startLesson,
    advancePhase,
  } = useLessonFlow();

  const isExercise = session?.phase === 'exercise';
  const isSummary = session?.phase === 'summary';
  const isCompleted = session?.phase === 'completed';

  return (
    <ScrollView contentContainerStyle={styles.container} testID="lesson.screen">
      {session ? (
        <>
          <Text style={styles.title} testID="lesson.title">
            {session.lessonTitle}
          </Text>
          <Text style={styles.subtitle}>
            Step {session.step} / {session.totalSteps}
          </Text>
          <View style={styles.phaseCard}>
            <Text style={styles.phaseLabel}>Phase</Text>
            <Text style={styles.phaseValue} testID="lesson.phase">
              {session.phase}
            </Text>
          </View>

          {motivationMessage && session.phase === 'intro' ? (
            <View style={styles.messageCard}>
              <Text style={styles.messageLabel}>Motivation</Text>
              <Text style={styles.messageBody} testID="lesson.motivation.message">
                {motivationMessage}
              </Text>
            </View>
          ) : null}

          {!isCompleted ? (
            <View style={styles.messageCard}>
              <Text style={styles.messageLabel}>
                {isExercise ? 'Exercise' : isSummary ? 'Reflection' : 'Teacher'}
              </Text>
              <Text
                style={styles.messageBody}
                testID={isExercise ? 'lesson.exercise.prompt' : 'lesson.teacher.message'}
              >
                {isSummary && reflectionMessage ? reflectionMessage : teacherMessage}
              </Text>
            </View>
          ) : null}

          {isExercise ? (
            <SessionButton
              label="Submit answer"
              loading={isLoading}
              onPress={() => {
                void advancePhase();
              }}
              testID="lesson.exercise.submit"
            />
          ) : null}

          {!isCompleted && !isExercise ? (
            <SessionButton
              label={session.phase === 'intro' ? 'Start practice' : 'Continue'}
              loading={isLoading}
              onPress={() => {
                void advancePhase();
              }}
              testID="lesson.advance"
            />
          ) : null}

          {isCompleted ? (
            <Text style={styles.completed} testID="lesson.summary.done">
              Session complete. Great work!
            </Text>
          ) : null}
        </>
      ) : (
        <>
          <Text style={styles.title}>No active session</Text>
          <Text style={styles.subtitle}>Start a session from the dashboard to begin learning.</Text>
          <SessionButton
            label="Start session"
            loading={isLoading}
            onPress={() => {
              void startLesson();
            }}
            testID="button.lesson.start"
          />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  completed: {
    color: theme.colors.success,
    fontSize: 18,
    fontWeight: '600',
    textAlign: 'center',
  },
  container: {
    backgroundColor: theme.colors.background,
    flexGrow: 1,
    gap: theme.spacing[4],
    paddingHorizontal: theme.spacing.screenPaddingHorizontal,
    paddingVertical: theme.spacing.screenPaddingVertical,
  },
  messageBody: {
    color: theme.colors.textPrimary,
    fontSize: 16,
    lineHeight: 24,
  },
  messageCard: {
    backgroundColor: theme.colors.backgroundSecondary,
    borderRadius: theme.radius.card,
    gap: theme.spacing[2],
    padding: theme.spacing.cardPadding,
  },
  messageLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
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
