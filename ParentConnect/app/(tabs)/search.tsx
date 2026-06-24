import React, { useState } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, TextInput, Switch, Platform, useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, SearchResult } from '../../api/client';
import { CATEGORIES } from '../../constants/categories';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../../constants/theme';
import { rs, rf } from '../../constants/responsive';

const RADIUS_OPTIONS = [
  { label: '5 km', value: 5000 },
  { label: '10 km', value: 10000 },
  { label: '25 km', value: 25000 },
  { label: '50 km', value: 50000 },
];

export default function SearchScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ categoryId: string; location: string }>();

  const tablet = width >= 768;
  const hPad = tablet ? rs(32) : rs(16);

  const category = CATEGORIES.find((c) => c.id === params.categoryId) ?? CATEGORIES[0];
  const [location, setLocation] = useState(params.location || '');
  const [selectedSub, setSelectedSub] = useState(category.subcategories[0]);
  const [radius, setRadius] = useState(10000);
  const [asdFilter, setAsdFilter] = useState(false);
  const [searchTriggered, setSearchTriggered] = useState(!!params.location);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: ['search', location, category.id, selectedSub, radius, asdFilter],
    queryFn: () => api.searchServices(location, category.id, selectedSub, radius, asdFilter),
    enabled: searchTriggered && !!location.trim(),
    staleTime: 1000 * 60 * 5,
  });

  const results: SearchResult[] = data?.results || [];

  const handleSearch = () => {
    if (!location.trim()) return;
    setSearchTriggered(true);
    refetch();
  };

  const numColumns = tablet ? 2 : 1;
  const cardWidth = tablet
    ? (width - hPad * 2 - Spacing.md) / 2
    : undefined;

  const renderResult = ({ item }: { item: SearchResult }) => (
    <TouchableOpacity
      style={[styles.resultCard, cardWidth ? { width: cardWidth } : null]}
      onPress={() =>
        router.push({
          pathname: '/service/[id]',
          params: {
            id: item.business_id,
            serviceData: JSON.stringify(item),
            category: category.id,
          },
        })
      }
      activeOpacity={0.85}
    >
      <View style={[styles.resultIcon, { backgroundColor: category.bgColor }]}>
        <Ionicons name={category.icon as any} size={rs(22)} color={category.color} />
      </View>
      <View style={styles.resultInfo}>
        <Text style={styles.resultName} numberOfLines={1}>{item.name}</Text>
        <Text style={styles.resultAddress} numberOfLines={1}>{item.address}</Text>
        <View style={styles.resultMeta}>
          {item.rating != null && (
            <View style={styles.badge}>
              <Ionicons name="star" size={rs(11)} color="#f59e0b" />
              <Text style={styles.badgeText}>{item.rating.toFixed(1)}</Text>
              {item.user_ratings_total != null && (
                <Text style={styles.badgeCount}>({item.user_ratings_total})</Text>
              )}
            </View>
          )}
          <View style={styles.badge}>
            <Ionicons name="walk" size={rs(11)} color={Colors.textMuted} />
            <Text style={styles.badgeText}>
              {item.distance_meters < 1000
                ? `${item.distance_meters}m`
                : `${(item.distance_meters / 1000).toFixed(1)}km`}
            </Text>
          </View>
          {item.open_now != null && (
            <View style={[styles.openBadge, { backgroundColor: item.open_now ? '#dcfce7' : '#fee2e2' }]}>
              <Text style={[styles.openText, { color: item.open_now ? '#16a34a' : '#dc2626' }]}>
                {item.open_now ? 'Open' : 'Closed'}
              </Text>
            </View>
          )}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={rs(16)} color={Colors.textMuted} />
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingHorizontal: hPad }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.backBtn}
        >
          <Ionicons name="arrow-back" size={rs(22)} color={Colors.text} />
        </TouchableOpacity>
        <View style={[styles.catIcon, { backgroundColor: category.bgColor }]}>
          <Ionicons name={category.icon as any} size={rs(16)} color={category.color} />
        </View>
        <Text style={styles.headerTitle}>{category.name}</Text>
      </View>

      {/* ── Search Bar ── */}
      <View style={[styles.searchBar, { marginHorizontal: hPad }]}>
        <Ionicons name="location-outline" size={rs(18)} color={Colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Suburb or city..."
          placeholderTextColor={Colors.textMuted}
          value={location}
          onChangeText={setLocation}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
        />
        <TouchableOpacity style={styles.searchBtn} onPress={handleSearch}>
          <Ionicons name="search" size={rs(17)} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* ── Subcategory Chips ── */}
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        data={category.subcategories}
        keyExtractor={(s) => s}
        contentContainerStyle={[styles.subList, { paddingHorizontal: hPad }]}
        renderItem={({ item: sub }) => (
          <TouchableOpacity
            style={[styles.subChip, selectedSub === sub && styles.subChipActive]}
            onPress={() => {
              setSelectedSub(sub);
              setSearchTriggered(true);
            }}
          >
            <Text style={[styles.subChipText, selectedSub === sub && styles.subChipTextActive]}>
              {sub}
            </Text>
          </TouchableOpacity>
        )}
      />

      {/* ── Filters ── */}
      <View style={[styles.filters, { paddingHorizontal: hPad }]}>
        {/* Radius – wraps on very small screens */}
        <View style={styles.radiusRow}>
          <Text style={styles.filterLabel}>Radius:</Text>
          <View style={styles.radiusBtns}>
            {RADIUS_OPTIONS.map((r) => (
              <TouchableOpacity
                key={r.value}
                style={[styles.radiusBtn, radius === r.value && styles.radiusBtnActive]}
                onPress={() => setRadius(r.value)}
              >
                <Text style={[styles.radiusBtnText, radius === r.value && styles.radiusBtnTextActive]}>
                  {r.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        {/* ASD/ADHD toggle */}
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

      {/* ── Results ── */}
      {isFetching ? (
        <View style={styles.centred}>
          <ActivityIndicator size="large" color={Colors.primary} />
          <Text style={styles.centredText}>Finding services near you...</Text>
        </View>
      ) : error ? (
        <View style={styles.centred}>
          <Ionicons name="alert-circle-outline" size={rs(48)} color={Colors.error} />
          <Text style={styles.centredTitle}>Something went wrong</Text>
          <Text style={styles.centredText}>Check your connection and try again.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : !searchTriggered ? (
        <View style={styles.centred}>
          <Ionicons name="search-outline" size={rs(48)} color={Colors.textMuted} />
          <Text style={styles.centredTitle}>Ready to search</Text>
          <Text style={styles.centredText}>Enter a location and tap search.</Text>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.centred}>
          <Ionicons name="map-outline" size={rs(48)} color={Colors.textMuted} />
          <Text style={styles.centredTitle}>No results found</Text>
          <Text style={styles.centredText}>Try a different subcategory or larger radius.</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.business_id}
          renderItem={renderResult}
          numColumns={numColumns}
          key={numColumns} // force remount when columns change
          contentContainerStyle={[styles.resultsList, { paddingHorizontal: hPad }]}
          columnWrapperStyle={numColumns > 1 ? { gap: Spacing.md } : undefined}
          showsVerticalScrollIndicator={false}
          ListHeaderComponent={
            <Text style={styles.resultCount}>{results.length} results found</Text>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  backBtn: { padding: rs(4) },
  catIcon: {
    width: rs(32), height: rs(32), borderRadius: rs(8),
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text, flex: 1 },

  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    paddingLeft: Spacing.md, paddingRight: rs(6),
    paddingVertical: Platform.OS === 'ios' ? rs(11) : rs(7),
    marginBottom: Spacing.sm,
    ...Shadow.sm,
  },
  searchInput: { flex: 1, fontSize: FontSize.md, color: Colors.text, minHeight: rs(22) },
  searchBtn: {
    backgroundColor: Colors.primary,
    width: rs(36), height: rs(36), borderRadius: rs(18),
    alignItems: 'center', justifyContent: 'center',
  },

  subList: { gap: Spacing.sm, paddingBottom: Spacing.sm },
  subChip: {
    paddingHorizontal: Spacing.md, paddingVertical: rs(6),
    borderRadius: Radius.full, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
  },
  subChipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  subChipText: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: '500' },
  subChipTextActive: { color: '#fff', fontWeight: '600' },

  filters: { marginBottom: Spacing.sm, gap: Spacing.sm },
  filterLabel: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.textSecondary },
  radiusRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, flexWrap: 'wrap' },
  radiusBtns: { flexDirection: 'row', gap: Spacing.xs, flexWrap: 'wrap' },
  radiusBtn: {
    paddingHorizontal: Spacing.sm, paddingVertical: rs(5),
    borderRadius: Radius.sm, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
  },
  radiusBtnActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primary },
  radiusBtnText: { fontSize: FontSize.sm, color: Colors.textSecondary },
  radiusBtnTextActive: { color: Colors.primary, fontWeight: '600' },
  asdRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    minHeight: rs(48),
  },
  asdLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  asdDot: { width: rs(8), height: rs(8), borderRadius: rs(4), backgroundColor: Colors.asd },
  asdText: { fontSize: FontSize.sm, color: Colors.text, fontWeight: '500' },

  centred: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm, padding: Spacing.xl },
  centredTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text },
  centredText: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center' },
  retryBtn: {
    marginTop: Spacing.sm, backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
  },
  retryText: { color: '#fff', fontWeight: '600', fontSize: FontSize.md },

  resultsList: { paddingTop: Spacing.sm, paddingBottom: rs(24) },
  resultCount: { fontSize: FontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.sm },
  resultCard: {
    flex: 1,
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.sm,
    ...Shadow.sm,
  },
  resultIcon: {
    width: rs(48), height: rs(48), borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  resultInfo: { flex: 1, minWidth: 0 },
  resultName: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text, marginBottom: rs(2) },
  resultAddress: { fontSize: FontSize.xs, color: Colors.textSecondary, marginBottom: rs(4) },
  resultMeta: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap', alignItems: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: rs(2) },
  badgeText: { fontSize: FontSize.xs, fontWeight: '600', color: Colors.text },
  badgeCount: { fontSize: rs(10), color: Colors.textMuted },
  openBadge: { paddingHorizontal: rs(6), paddingVertical: rs(1), borderRadius: rs(4) },
  openText: { fontSize: rs(10), fontWeight: '600' },
});
