import { StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme';

interface StreakBadgeProps {
  readonly days: number;
  readonly testID?: string;
}

export function StreakBadge({ days, testID = 'streak.badge' }: StreakBadgeProps) {
  return (
    <View style={styles.badge} testID={testID}>
      <Text style={styles.icon}>🔥</Text>
      <Text style={styles.text}>{days} days</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    backgroundColor: theme.colors.streakMuted,
    borderRadius: theme.radius.full,
    flexDirection: 'row',
    gap: theme.spacing[1],
    paddingHorizontal: theme.spacing[3],
    paddingVertical: theme.spacing[1],
  },
  icon: {
    fontSize: 14,
  },
  text: {
    color: theme.colors.streak,
    fontSize: 14,
    fontWeight: '600',
  },
});
