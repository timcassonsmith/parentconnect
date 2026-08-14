import React, { useState, useEffect } from 'react';
import {
  View, Text, FlatList, TouchableOpacity, StyleSheet,
  ActivityIndicator, TextInput, Switch, Platform, useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, SearchResult } from '../../../api/client';
import { CATEGORIES } from '../../../constants/categories';
import { useUserPreferences } from '../../../context/UserPreferencesContext';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../../../constants/theme';
import { rs } from '../../../constants/responsive';
import SearchRadiusHint from '../../../components/SearchRadiusHint';
import { DEFAULT_SEARCH_RADIUS_M } from '../../../constants/searchRadius';

function getErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message: string }).message);
    if (msg.includes('Network Error') || msg.includes('timeout')) {
      return 'Cannot reach the server. Check the backend is running and EXPO_PUBLIC_API_URL in .env matches your PC IP.';
    }
    return msg;
  }
  return 'Something went wrong. Please try again.';
}

export default function SearchResultsScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{
    categoryId: string;
    subcategoryId: string;
    subcategoryLabel: string;
    subcategoryKey: string;
    location: string;
    asdFilter?: string;
  }>();
  const { defaultSearchRadius } = useUserPreferences();

  const tablet = width >= 768;
  const hPad = tablet ? rs(32) : rs(16);
  const numColumns = tablet ? 2 : 1;
  const cardWidth = tablet ? (width - hPad * 2 - Spacing.md) / 2 : undefined;

  const category = CATEGORIES.find((c) => c.id === params.categoryId) ?? CATEGORIES[0];
  const [location, setLocation] = useState(params.location || '');
  const [asdFilter, setAsdFilter] = useState(params.asdFilter === '1');
  const radius = defaultSearchRadius || DEFAULT_SEARCH_RADIUS_M;
  const subKey = params.subcategoryKey || params.subcategoryId || '';
  const subLabel = params.subcategoryLabel || 'Results';

  useEffect(() => {
    setLocation(params.location || '');
    setAsdFilter(params.asdFilter === '1');
  }, [params.categoryId, params.subcategoryId, params.location, params.asdFilter]);

  const { data, isFetching, error, refetch, isError } = useQuery({
    queryKey: ['search', location, category.id, subKey, radius, asdFilter],
    queryFn: () => api.searchServices(location, category.id, subKey, radius, asdFilter),
    enabled: !!subKey && !!location.trim(),
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  const results: SearchResult[] = data?.results || [];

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
        </View>
      </View>
      <Ionicons name="chevron-forward" size={rs(16)} color={Colors.textMuted} />
    </TouchableOpacity>
  );

  const listHeader = (
    <View style={styles.listHeader}>
      <View style={styles.searchBar}>
        <Ionicons name="location-outline" size={rs(18)} color={Colors.textSecondary} />
        <TextInput
          style={styles.searchInput}
          placeholder="Suburb or city..."
          placeholderTextColor={Colors.textMuted}
          value={location}
          onChangeText={setLocation}
          onSubmitEditing={() => refetch()}
          returnKeyType="search"
        />
        <TouchableOpacity style={styles.searchBtn} onPress={() => refetch()}>
          <Ionicons name="search" size={rs(17)} color="#fff" />
        </TouchableOpacity>
      </View>

      <SearchRadiusHint radiusMeters={radius} />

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

      <Text style={styles.resultCount}>
        {isFetching ? `Searching for ${subLabel}…` : `${results.length} ${subLabel} near ${location}`}
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={[styles.header, { paddingHorizontal: hPad }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={rs(22)} color={Colors.text} />
        </TouchableOpacity>
        <View style={[styles.catIcon, { backgroundColor: category.bgColor }]}>
          <Ionicons name={category.icon as any} size={rs(16)} color={category.color} />
        </View>
        <Text style={styles.headerTitle}>{subLabel}</Text>
      </View>

      {isFetching && results.length === 0 ? (
        <View style={styles.centred}>
          {listHeader}
          <ActivityIndicator size="large" color={Colors.primary} style={{ marginTop: Spacing.xl }} />
        </View>
      ) : isError ? (
        <View style={[styles.centred, { paddingHorizontal: hPad }]}>
          {listHeader}
          <Ionicons name="alert-circle-outline" size={rs(48)} color={Colors.error} />
          <Text style={styles.centredTitle}>Search failed</Text>
          <Text style={styles.centredText}>{getErrorMessage(error)}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.business_id}
          renderItem={renderResult}
          numColumns={numColumns}
          key={numColumns}
          ListHeaderComponent={listHeader}
          contentContainerStyle={[styles.resultsList, { paddingHorizontal: hPad }]}
          columnWrapperStyle={numColumns > 1 ? { gap: Spacing.md } : undefined}
          showsVerticalScrollIndicator
          ListEmptyComponent={
            !isFetching ? (
              <View style={styles.empty}>
                <Ionicons name="map-outline" size={rs(48)} color={Colors.textMuted} />
                <Text style={styles.centredTitle}>No results found</Text>
                <Text style={styles.centredText}>Try a larger radius in Settings or a different location.</Text>
              </View>
            ) : null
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
  catIcon: {
    width: rs(32), height: rs(32), borderRadius: rs(8),
    alignItems: 'center', justifyContent: 'center',
  },
  headerTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text, flex: 1 },
  listHeader: { gap: Spacing.sm, paddingBottom: Spacing.sm },
  searchBar: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surface, borderRadius: Radius.full,
    paddingLeft: Spacing.md, paddingRight: rs(6),
    paddingVertical: Platform.OS === 'ios' ? rs(11) : rs(7),
    ...Shadow.sm,
  },
  searchInput: { flex: 1, fontSize: FontSize.md, color: Colors.text },
  searchBtn: {
    backgroundColor: Colors.primary, width: rs(36), height: rs(36),
    borderRadius: rs(18), alignItems: 'center', justifyContent: 'center',
  },
  asdRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
  },
  asdLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  asdDot: { width: rs(8), height: rs(8), borderRadius: rs(4), backgroundColor: Colors.asd },
  asdText: { fontSize: FontSize.sm, color: Colors.text, fontWeight: '500' },
  resultCount: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: '600' },
  resultsList: { paddingBottom: rs(32) },
  centred: { flex: 1, alignItems: 'center', gap: Spacing.sm, padding: Spacing.md },
  centredTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text },
  centredText: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center' },
  empty: { alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xl },
  retryBtn: {
    marginTop: Spacing.sm, backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: Radius.full,
  },
  retryText: { color: '#fff', fontWeight: '600', fontSize: FontSize.md },
  resultCard: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.sm, ...Shadow.sm,
  },
  resultIcon: {
    width: rs(48), height: rs(48), borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  resultInfo: { flex: 1, minWidth: 0 },
  resultName: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text },
  resultAddress: { fontSize: FontSize.xs, color: Colors.textSecondary },
  resultMeta: { flexDirection: 'row', gap: Spacing.sm, marginTop: rs(4) },
  badge: { flexDirection: 'row', alignItems: 'center', gap: rs(2) },
  badgeText: { fontSize: FontSize.xs, fontWeight: '600', color: Colors.text },
});
