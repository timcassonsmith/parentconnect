import React from 'react';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { radiusToKm } from '../constants/searchRadius';
import { Colors, FontSize, Spacing } from '../constants/theme';

interface Props {
  radiusMeters: number;
}

/** One-line hint that radius is configured in Settings. */
export default function SearchRadiusHint({ radiusMeters }: Props) {
  const router = useRouter();
  return (
    <TouchableOpacity onPress={() => router.push('/(tabs)/settings')} style={styles.wrap}>
      <Text style={styles.text}>
        Searching within {radiusToKm(radiusMeters)} km · adjust in Settings
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: Spacing.sm },
  text: { fontSize: FontSize.xs, color: Colors.primary, fontWeight: '500' },
});
