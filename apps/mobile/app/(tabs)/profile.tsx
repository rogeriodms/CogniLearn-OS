import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAnalytics, useCogniLearnConfig, useDigitalTwin } from '@cognilearn/sdk-react-native';

import { MasteryCard } from '../../components/MasteryCard';
import { StreakBadge } from '../../components/StreakBadge';
import { theme } from '../../theme';

export default function ProfileScreen() {
  const { displayName } = useCogniLearnConfig();
  const { snapshot, isLoading: twinLoading } = useDigitalTwin();
  const { summary, isLoading: analyticsLoading } = useAnalytics();

  const isLoading = twinLoading || analyticsLoading;
  const name = displayName ?? snapshot?.displayName ?? 'Learner';

  if (isLoading) {
    return (
      <View style={styles.centered} testID="profile.loading">
        <ActivityIndicator color={theme.colors.primary} size="large" />
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container} testID="profile.screen">
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>{name.charAt(0).toUpperCase()}</Text>
      </View>
      <Text style={styles.name}>{name}</Text>
      <Text style={styles.meta}>Learner since Jan 25</Text>

      <StreakBadge days={summary?.streakDays ?? snapshot?.streakDays ?? 0} />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Digital Twin</Text>
        <View style={styles.twinCard}>
          <Text style={styles.twinLine}>
            Strong: {snapshot?.strengths.join(', ') ?? '—'}
          </Text>
          <Text style={styles.twinLine}>
            Improve: {snapshot?.weaknesses.join(', ') ?? '—'}
          </Text>
          <Text style={styles.twinLine}>Style: {snapshot?.learningStyle ?? '—'}</Text>
        </View>
      </View>

      <MasteryCard label="Global mastery" mastery={snapshot?.masteryGlobal ?? 0} />

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Settings</Text>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Daily goal</Text>
          <Text style={styles.settingValue}>15 min</Text>
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Reminders</Text>
          <Text style={styles.settingValue}>On</Text>
        </View>
        <View style={styles.settingRow}>
          <Text style={styles.settingLabel}>Theme</Text>
          <Text style={styles.settingValue}>System</Text>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    alignSelf: 'center',
    backgroundColor: theme.colors.primaryMuted,
    borderRadius: theme.radius.full,
    height: 72,
    justifyContent: 'center',
    width: 72,
  },
  avatarText: {
    color: theme.colors.primary,
    fontSize: 28,
    fontWeight: '700',
  },
  centered: {
    alignItems: 'center',
    backgroundColor: theme.colors.background,
    flex: 1,
    justifyContent: 'center',
  },
  container: {
    backgroundColor: theme.colors.background,
    gap: theme.spacing[4],
    paddingHorizontal: theme.spacing.screenPaddingHorizontal,
    paddingVertical: theme.spacing.screenPaddingVertical,
  },
  meta: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  name: {
    color: theme.colors.textPrimary,
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
  },
  section: {
    gap: theme.spacing[2],
  },
  sectionTitle: {
    color: theme.colors.textPrimary,
    fontSize: 18,
    fontWeight: '600',
  },
  settingLabel: {
    color: theme.colors.textPrimary,
    fontSize: 16,
  },
  settingRow: {
    alignItems: 'center',
    borderBottomColor: theme.colors.border,
    borderBottomWidth: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: theme.spacing[3],
  },
  settingValue: {
    color: theme.colors.textSecondary,
    fontSize: 16,
  },
  twinCard: {
    backgroundColor: theme.colors.backgroundSecondary,
    borderRadius: theme.radius.card,
    gap: theme.spacing[2],
    padding: theme.spacing.cardPadding,
  },
  twinLine: {
    color: theme.colors.textSecondary,
    fontSize: 14,
  },
});
