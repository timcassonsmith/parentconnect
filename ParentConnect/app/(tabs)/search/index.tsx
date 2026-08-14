import React, { useState, useEffect } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
  TextInput, Switch, Platform, useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CATEGORIES, Subcategory, subcategorySearchKey } from '../../../constants/categories';
import { useUserPreferences } from '../../../context/UserPreferencesContext';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../../../constants/theme';
import { rs } from '../../../constants/responsive';
import SearchRadiusHint from '../../../components/SearchRadiusHint';
import { DEFAULT_SEARCH_RADIUS_M } from '../../../constants/searchRadius';

export default function SearchPickerScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ categoryId: string; location: string }>();
  const { defaultLocation, defaultSearchRadius } = useUserPreferences();

  const tablet = width >= 768;
  const hPad = tablet ? rs(32) : rs(16);
  const gridGap = Spacing.md;
  const gridCols = tablet ? 4 : 2;
  const gridItemWidth = (width - hPad * 2 - gridGap * (gridCols - 1)) / gridCols;

  const category = CATEGORIES.find((c) => c.id === params.categoryId) ?? CATEGORIES[0];
  const [location, setLocation] = useState(params.location || defaultLocation || '');
  const [asdFilter, setAsdFilter] = useState(false);
  const radius = defaultSearchRadius || DEFAULT_SEARCH_RADIUS_M;

  useEffect(() => {
    if (!location && defaultLocation) setLocation(defaultLocation);
  }, [defaultLocation]);

  useEffect(() => {
    if (params.location) setLocation(params.location);
  }, [params.categoryId, params.location]);

  const openResults = (sub: Subcategory) => {
    if (!location.trim()) return;
    router.push({
      pathname: '/search/results',
      params: {
        categoryId: category.id,
        subcategoryId: sub.id,
        subcategoryLabel: sub.label,
        subcategoryKey: subcategorySearchKey(sub),
        location: location.trim(),
        asdFilter: asdFilter ? '1' : '0',
      },
    });
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.header, { paddingHorizontal: hPad }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={rs(22)} color={Colors.text} />
        </TouchableOpacity>
        <View style={[styles.catIcon, { backgroundColor: category.bgColor }]}>
          <Ionicons name={category.icon as any} size={rs(16)} color={category.color} />
        </View>
        <Text style={styles.headerTitle}>{category.name}</Text>
      </View>

      <View style={[styles.searchBar, { marginHorizontal: hPad }]}>
        <Ionicons name="location-outline" size={rs(18)} color={Colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Suburb or city..."
          placeholderTextColor={Colors.textMuted}
          value={location}
          onChangeText={setLocation}
          returnKeyType="done"
        />
        {location.length > 0 && (
          <TouchableOpacity onPress={() => setLocation('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Ionicons name="close-circle" size={rs(18)} color={Colors.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {location.trim() ? (
        <View style={{ marginHorizontal: hPad, marginBottom: Spacing.xs }}>
          <SearchRadiusHint radiusMeters={radius} />
        </View>
      ) : null}

      <View style={[styles.filters, { paddingHorizontal: hPad }]}>
        <View style={styles.asdRow}>
          <View style={styles.asdLabel}>
            <View style={styles.asdDot} />
            <Text style={styles.asdText}>ASD/ADHD Friendly only</Text>
          </View>
          <Switch
            value={asdFilter}
            onValueChange={setAsdFilter}
            trackColor={{ false: Colors.border, true: Colors.asd + '80' }}
            thumbColor={asdFilter ? Colors.asd : Colors.textMuted}
          />
        </View>
      </View>

      <View style={[styles.gridSection, { paddingHorizontal: hPad, flex: 1 }]}>
        <Text style={styles.gridLabel}>Select a service type to search</Text>
        {!location.trim() ? (
          <View style={styles.hintBox}>
            <Ionicons name="location-outline" size={rs(32)} color={Colors.textMuted} />
            <Text style={styles.hintText}>Enter a location above, then choose a service type.</Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {category.subcategories.map((sub) => (
              <TouchableOpacity
                key={sub.id}
                style={[styles.gridItem, { width: gridItemWidth }]}
                onPress={() => openResults(sub)}
                activeOpacity={0.8}
              >
                <View style={[styles.gridIconCircle, { backgroundColor: category.bgColor }]}>
                  <Ionicons name={sub.icon as any} size={rs(32)} color={category.color} />
                </View>
                <Text style={styles.gridLabel2}>{sub.label}</Text>
                <Ionicons name="chevron-forward" size={rs(16)} color={Colors.textMuted} style={{ marginTop: rs(4) }} />
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  catIcon: {
    width: rs(32), height: rs(32), borderRadius: rs(8),
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text, flex: 1 },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surface, borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? rs(11) : rs(7),
    marginBottom: Spacing.sm, ...Shadow.sm,
  },
  searchInput: { flex: 1, fontSize: FontSize.md, color: Colors.text },
  filters: { marginBottom: Spacing.md },
  asdRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
  },
  asdLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  asdDot: { width: rs(8), height: rs(8), borderRadius: rs(4), backgroundColor: Colors.asd },
  asdText: { fontSize: FontSize.sm, color: Colors.text, fontWeight: '500' },
  gridSection: { marginBottom: Spacing.md },
  gridLabel: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.textSecondary, marginBottom: Spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  gridItem: {
    alignItems: 'center', paddingVertical: Spacing.md,
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    borderWidth: 1, borderColor: Colors.border, ...Shadow.sm,
  },
  gridIconCircle: {
    width: rs(64), height: rs(64), borderRadius: rs(32),
    alignItems: 'center', justifyContent: 'center', marginBottom: Spacing.sm,
  },
  gridLabel2: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text },
  hintBox: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.xl,
  },
  hintText: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center' },
});
