import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  useAnalytics,
  useCogniLearnConfig,
  useDigitalTwin,
  useStartSession,
} from '@cognilearn/sdk-react-native';

import { MasteryCard } from '../../components/MasteryCard';
import { SessionButton } from '../../components/SessionButton';
import { StreakBadge } from '../../components/StreakBadge';
import { theme } from '../../theme';

export default function DashboardScreen() {
  const { displayName } = useCogniLearnConfig();
  const { snapshot, isLoading: twinLoading } = useDigitalTwin();
  const { summary, isLoading: analyticsLoading } = useAnalytics();
  const { startSession, isLoading: sessionLoading } = useStartSession();

  const isLoading = twinLoading || analyticsLoading;
  const name = displayName ?? snapshot?.displayName ?? 'Learner';
  const streak = summary?.streakDays ?? snapshot?.streakDays ?? 0;
  const mastery = snapshot?.masteryGlobal ?? 0;

  const handleStartSession = async () => {
    await startSession();
    router.push('/lesson');
  };

  if (isLoading) {
    return (
      <View style={styles.centered} testID="dashboard.loading">
        <ActivityIndicator color={theme.colors.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} testID="dashboard.screen">
      <View style={styles.header}>
        <Text style={styles.greeting}>Hello, {name}!</Text>
        <StreakBadge days={streak} />
      </View>

      <MasteryCard label="Global mastery" mastery={mastery} />

      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{summary?.today.minutesStudied ?? 0}</Text>
          <Text style={styles.statLabel}>min today</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>{summary?.today.reviewsCompleted ?? 0}</Text>
          <Text style={styles.statLabel}>reviews</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statValue}>
            {Math.round((summary?.today.accuracy ?? 0) * 100)}%
          </Text>
          <Text style={styles.statLabel}>accuracy</Text>
        </View>
      </View>

      <SessionButton
        label="Start session"
        loading={sessionLoading}
        onPress={() => {
          void handleStartSession();
        }}
        testID="button.dashboard.start"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  centered: {
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    flex: 1,
    justifyContent: 'center',
  },
  container: {
    backgroundColor: theme.colors.background,
    gap: theme.spacing.sectionGap,
    paddingHorizontal: theme.spacing.screenPaddingHorizontal,
    paddingVertical: theme.spacing.screenPaddingVertical,
  },
  greeting: {
    color: theme.colors.textPrimary,
    flex: 1,
    fontSize: 24,
    fontWeight: '700',
  },
  header: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: theme.spacing[3],
  },
  statCard: {
    alignItems: 'center',
    backgroundColor: theme.colors.backgroundSecondary,
    borderRadius: theme.radius.card,
    flex: 1,
    padding: theme.spacing[3],
  },
  statLabel: {
    color: theme.colors.textSecondary,
    fontSize: 12,
    marginTop: theme.spacing[1],
  },
  statValue: {
    color: theme.colors.textPrimary,
    fontSize: 20,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: theme.spacing[3],
  },
});
