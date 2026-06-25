import { StyleSheet, Text, View } from 'react-native';

import { theme } from '../theme';

interface MasteryCardProps {
  readonly label: string;
  readonly mastery: number;
  readonly testID?: string;
}

function masteryColor(value: number): string {
  if (value >= 0.7) {
    return theme.colors.masteryHigh;
  }
  if (value >= 0.4) {
    return theme.colors.masteryMid;
  }
  return theme.colors.masteryLow;
}

export function MasteryCard({ label, mastery, testID = 'mastery.card' }: MasteryCardProps) {
  const percent = Math.round(mastery * 100);
  const fillWidth = `${Math.min(Math.max(mastery, 0), 1) * 100}%`;

  return (
    <View style={styles.card} testID={testID}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{percent}%</Text>
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: fillWidth as `${number}%`, backgroundColor: masteryColor(mastery) },
          ]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.colors.surface,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.card,
    borderWidth: 1,
    padding: theme.spacing.cardPadding,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: theme.spacing[2],
  },
  label: {
    color: theme.colors.textSecondary,
    fontSize: 14,
    fontWeight: '500',
  },
  value: {
    color: theme.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  track: {
    backgroundColor: theme.colors.masteryTrack,
    borderRadius: theme.radius.full,
    height: 8,
    overflow: 'hidden',
  },
  fill: {
    borderRadius: theme.radius.full,
    height: '100%',
  },
});
