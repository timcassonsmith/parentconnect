import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  TextInput, Switch, Platform, useWindowDimensions,
  ActivityIndicator, Modal, Image, Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  api, ActivityVenue, CommunityEvent,
} from '../../api/client';
import {
  ACTIVITY_CATEGORIES, DATE_PRESETS, DatePresetId,
  ActivityMode, getDateRange,
} from '../../constants/activities';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../../constants/theme';
import { rs, rf } from '../../constants/responsive';
import { useUserPreferences } from '../../context/UserPreferencesContext';
import SearchRadiusHint from '../../components/SearchRadiusHint';
import { DEFAULT_SEARCH_RADIUS_M } from '../../constants/searchRadius';

function getErrorMessage(err: unknown): string {
  if (err && typeof err === 'object' && 'message' in err) {
    const msg = String((err as { message: string }).message);
    if (msg.includes('Network Error') || msg.includes('timeout')) {
      return 'Cannot reach the server. Check the backend is running and your .env API URL.';
    }
    return msg;
  }
  return 'Something went wrong.';
}

type ListItem =
  | { kind: 'event'; data: CommunityEvent }
  | { kind: 'venue'; data: ActivityVenue };

export default function WhatsOnScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ location?: string; radius?: string }>();
  const { defaultLocation, defaultSearchRadius } = useUserPreferences();
  const { width } = useWindowDimensions();
  const tablet = width >= 768;
  const hPad = tablet ? rs(32) : rs(16);

  const [location, setLocation] = useState(params.location || defaultLocation || '');
  const [category, setCategory] = useState('all');
  const [activityMode, setActivityMode] = useState<ActivityMode>('family');
  const [datePreset, setDatePreset] = useState<DatePresetId>('weekend');
  const radius = defaultSearchRadius || DEFAULT_SEARCH_RADIUS_M;
  const [asdFilter, setAsdFilter] = useState(false);
  const [vibe, setVibe] = useState('');
  const [searchTriggered, setSearchTriggered] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<CommunityEvent | null>(null);

  useEffect(() => {
    if (!location && defaultLocation) setLocation(defaultLocation);
  }, [defaultLocation]);

  const dateRange = getDateRange(datePreset);

  const { data, isFetching, error, refetch } = useQuery({
    queryKey: [
      'whats-on', location, category, activityMode,
      radius, asdFilter, vibe, datePreset,
    ],
    queryFn: () =>
      api.planActivities({
        location,
        category,
        activity_mode: activityMode,
        radius,
        asd_adhd_filter: asdFilter,
        vibe: vibe.trim() || undefined,
        ...dateRange,
      }),
    enabled: searchTriggered && !!location.trim(),
    staleTime: 1000 * 60 * 5,
    retry: 1,
  });

  const handleSearch = () => {
    if (!location.trim()) return;
    setSearchTriggered(true);
  };

  const catMeta = ACTIVITY_CATEGORIES.find((c) => c.id === category) ?? ACTIVITY_CATEGORIES[0];

  const listItems: ListItem[] = [
    ...(data?.events ?? []).map((e) => ({ kind: 'event' as const, data: e })),
    ...(data?.venues ?? []).map((v) => ({ kind: 'venue' as const, data: v })),
  ];

  const renderItem = ({ item }: { item: ListItem }) => {
    if (item.kind === 'event') {
      const ev = item.data;
      return (
        <TouchableOpacity
          style={styles.resultCard}
          onPress={() => setSelectedEvent(ev)}
          activeOpacity={0.85}
        >
          <View style={[styles.resultIcon, { backgroundColor: '#fef3c7' }]}>
            <Ionicons name="calendar" size={rs(22)} color="#d97706" />
          </View>
          <View style={styles.resultInfo}>
            <View style={styles.badgeRow}>
              {ev.source === 'ai_search' ? (
                <View style={styles.aiBadge}>
                  <Ionicons name="sparkles" size={rs(10)} color="#7c3aed" />
                  <Text style={styles.aiBadgeText}>AI found</Text>
                </View>
              ) : (
                <View style={styles.communityBadge}>
                  <Text style={styles.communityBadgeText}>Community</Text>
                </View>
              )}
              {ev.event_type && (
                <Text style={styles.typeTag}>{ev.event_type}</Text>
              )}
            </View>
            <Text style={styles.resultName} numberOfLines={1}>{ev.name}</Text>
            {ev.date && (
              <Text style={styles.resultMetaText}>
                {ev.date}{ev.start_time ? ` · ${ev.start_time}` : ''}
              </Text>
            )}
            <Text style={styles.resultAddress} numberOfLines={1}>{ev.address}</Text>
            {ev.price && <Text style={styles.priceText}>{ev.price}</Text>}
          </View>
          <Ionicons name="chevron-forward" size={rs(16)} color={Colors.textMuted} />
        </TouchableOpacity>
      );
    }

    const venue = item.data;
    return (
      <TouchableOpacity
        style={styles.resultCard}
        onPress={() =>
          router.push({
            pathname: '/service/[id]',
            params: {
              id: venue.id,
              serviceData: JSON.stringify({
                business_id: venue.id,
                name: venue.name,
                address: venue.address,
                latitude: venue.latitude,
                longitude: venue.longitude,
                category: 'fun',
                subcategory: category,
                rating: venue.rating,
                user_ratings_total: venue.user_ratings_total,
                place_id: venue.place_id,
                photo_reference: venue.photo_reference,
                distance_meters: venue.distance_meters,
                source: venue.source,
                open_now: venue.open_now,
              }),
              category: 'fun',
            },
          })
        }
        activeOpacity={0.85}
      >
        <View style={[styles.resultIcon, { backgroundColor: catMeta.bgColor }]}>
          <Ionicons name={catMeta.icon as any} size={rs(22)} color={catMeta.color} />
        </View>
        <View style={styles.resultInfo}>
          <View style={styles.badgeRow}>
            <View style={styles.venueBadge}>
              <Text style={styles.venueBadgeText}>Nearby</Text>
            </View>
          </View>
          <Text style={styles.resultName} numberOfLines={1}>{venue.name}</Text>
          <Text style={styles.resultAddress} numberOfLines={1}>{venue.address}</Text>
          <View style={styles.metaRow}>
            {venue.rating != null && (
              <View style={styles.metaChip}>
                <Ionicons name="star" size={rs(11)} color="#f59e0b" />
                <Text style={styles.metaChipText}>{venue.rating.toFixed(1)}</Text>
              </View>
            )}
            <View style={styles.metaChip}>
              <Ionicons name="walk" size={rs(11)} color={Colors.textMuted} />
              <Text style={styles.metaChipText}>
                {venue.distance_meters < 1000
                  ? `${venue.distance_meters}m`
                  : `${(venue.distance_meters / 1000).toFixed(1)}km`}
              </Text>
            </View>
            {venue.open_now != null && (
              <Text style={[styles.openText, { color: venue.open_now ? '#16a34a' : '#dc2626' }]}>
                {venue.open_now ? 'Open' : 'Closed'}
              </Text>
            )}
          </View>
        </View>
        <Ionicons name="chevron-forward" size={rs(16)} color={Colors.textMuted} />
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingHorizontal: hPad }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>What's On</Text>
            <Text style={styles.subtitle}>AI + community search for playgroups & events</Text>
          </View>
          <View style={styles.headerIcon}>
            <Ionicons name="sparkles" size={rs(24)} color={Colors.primary} />
          </View>
        </View>

        {/* Location */}
        <View style={styles.locationBox}>
          <Ionicons name="location-outline" size={rs(20)} color={Colors.textSecondary} />
          <TextInput
            style={styles.locationInput}
            placeholder="Suburb or city..."
            placeholderTextColor={Colors.textMuted}
            value={location}
            onChangeText={setLocation}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
        </View>

        {location.trim() ? (
          <SearchRadiusHint radiusMeters={radius} />
        ) : null}

        {/* Activity mode */}
        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeBtn, activityMode === 'family' && styles.modeBtnActive]}
            onPress={() => setActivityMode('family')}
          >
            <Ionicons
              name="leaf-outline"
              size={rs(18)}
              color={activityMode === 'family' ? Colors.primary : Colors.textMuted}
            />
            <Text style={[styles.modeText, activityMode === 'family' && styles.modeTextActive]}>
              Family Activity
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, activityMode === 'local' && styles.modeBtnActive]}
            onPress={() => setActivityMode('local')}
          >
            <Ionicons
              name="ticket-outline"
              size={rs(18)}
              color={activityMode === 'local' ? Colors.primary : Colors.textMuted}
            />
            <Text style={[styles.modeText, activityMode === 'local' && styles.modeTextActive]}>
              Local Event
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={styles.modeHint}>
          {activityMode === 'family'
            ? 'Open-ended outings — parks, walks, explore at your own pace'
            : 'Structured activities — classes, playgroups, sessions'}
        </Text>

        {/* Category chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {ACTIVITY_CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[styles.chip, category === cat.id && styles.chipActive]}
              onPress={() => setCategory(cat.id)}
            >
              <Ionicons
                name={cat.icon as any}
                size={rs(14)}
                color={category === cat.id ? '#fff' : cat.color}
              />
              <Text style={[styles.chipText, category === cat.id && styles.chipTextActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Date presets */}
        <Text style={styles.sectionLabel}>When</Text>
        <View style={styles.presetRow}>
          {DATE_PRESETS.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[styles.presetBtn, datePreset === p.id && styles.presetBtnActive]}
              onPress={() => setDatePreset(p.id)}
            >
              <Text style={[styles.presetText, datePreset === p.id && styles.presetTextActive]}>
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Vibe */}
        <Text style={styles.sectionLabel}>Vibe (optional)</Text>
        <TextInput
          style={styles.vibeInput}
          placeholder='e.g. "quiet", "outdoor", "free", "sensory-friendly"'
          placeholderTextColor={Colors.textMuted}
          value={vibe}
          onChangeText={setVibe}
        />

        {/* Filters row */}
        <View style={styles.filtersCard}>
          <View style={styles.asdRow}>
            <View style={styles.asdLabel}>
              <View style={styles.asdDot} />
              <Text style={styles.asdText}>ASD/ADHD Friendly</Text>
            </View>
            <Switch
              value={asdFilter}
              onValueChange={setAsdFilter}
              trackColor={{ false: Colors.border, true: Colors.asd + '80' }}
              thumbColor={asdFilter ? Colors.asd : Colors.textMuted}
            />
          </View>
        </View>

        {/* Search button */}
        <TouchableOpacity style={styles.searchBtn} onPress={handleSearch}>
          <Ionicons name="search" size={rs(20)} color="#fff" />
          <Text style={styles.searchBtnText}>Find Activities (AI + nearby)</Text>
        </TouchableOpacity>

        {/* Results */}
        {isFetching ? (
          <View style={styles.centred}>
            <ActivityIndicator size="large" color={Colors.primary} />
            <Text style={styles.centredText}>Searching the web and nearby venues…</Text>
          </View>
        ) : error ? (
          <View style={styles.centred}>
            <Ionicons name="alert-circle-outline" size={rs(48)} color={Colors.error} />
            <Text style={styles.centredTitle}>Search failed</Text>
            <Text style={styles.centredText}>{getErrorMessage(error)}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => refetch()}>
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : !searchTriggered ? (
          <View style={styles.centred}>
            <Ionicons name="calendar-outline" size={rs(48)} color={Colors.textMuted} />
            <Text style={styles.centredTitle}>Ready to plan</Text>
            <Text style={styles.centredText}>
              Enter your suburb and tap Find Activities. AI searches the web for playgroups
              and events; Google finds nearby venues.
            </Text>
          </View>
        ) : listItems.length === 0 ? (
          <View style={styles.centred}>
            <Ionicons name="sad-outline" size={rs(48)} color={Colors.textMuted} />
            <Text style={styles.centredTitle}>No activities found</Text>
            <Text style={styles.centredText}>
              Try a different category, larger radius, or snap a flyer to add an event.
            </Text>
          </View>
        ) : (
          <View style={styles.resultsSection}>
            {data?.ai_search_status === 'ai_search_unconfigured' ? (
              <View style={styles.aiWarnBox}>
                <Ionicons name="information-circle-outline" size={rs(16)} color="#92400e" />
                <Text style={styles.aiWarnText}>
                  AI event search needs a Tavily API key (Admin → API Keys). Showing venues
                  and community events only.
                </Text>
              </View>
            ) : null}
            <Text style={styles.resultsSummary}>
              {(data?.ai_events_count ?? 0) > 0
                ? `${data?.ai_events_count} AI events · `
                : ''}
              {data?.total_events ?? 0} events · {data?.total_venues ?? 0} venues
            </Text>
            {listItems.map((item, i) => (
              <View key={`${item.kind}-${item.data.id}-${i}`}>
                {renderItem({ item })}
              </View>
            ))}
          </View>
        )}

        <View style={{ height: rs(24) }} />
      </ScrollView>

      {/* Community event detail modal */}
      <Modal
        visible={!!selectedEvent}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedEvent(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalPanel, { paddingHorizontal: hPad }]}>
            <View style={styles.modalHandle} />
            {selectedEvent && (
              <>
                {selectedEvent.image_url ? (
                  <Image
                    source={{ uri: selectedEvent.image_url }}
                    style={styles.modalImage}
                    resizeMode="cover"
                  />
                ) : null}
                <Text style={styles.modalTitle}>{selectedEvent.name}</Text>
                {selectedEvent.description && (
                  <Text style={styles.modalDesc}>{selectedEvent.description}</Text>
                )}
                {selectedEvent.source === 'ai_search' ? (
                  <Text style={styles.aiDisclaimer}>
                    Found via AI web search — confirm details with the organiser before attending.
                  </Text>
                ) : null}
                <View style={styles.modalDetails}>
                  {selectedEvent.date && (
                    <DetailRow icon="calendar" text={`${selectedEvent.date}${selectedEvent.start_time ? ` at ${selectedEvent.start_time}` : ''}`} />
                  )}
                  {selectedEvent.address && (
                    <DetailRow icon="location" text={selectedEvent.address} />
                  )}
                  {selectedEvent.price && (
                    <DetailRow icon="pricetag" text={selectedEvent.price} />
                  )}
                  {selectedEvent.source_url ? (
                    <TouchableOpacity onPress={() => Linking.openURL(selectedEvent.source_url!)}>
                      <DetailRow icon="globe" text="View source website" />
                    </TouchableOpacity>
                  ) : null}
                </View>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setSelectedEvent(null)}
                >
                  <Text style={styles.modalCloseText}>Close</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function DetailRow({ icon, text }: { icon: string; text: string }) {
  return (
    <View style={detailStyles.row}>
      <Ionicons name={icon as any} size={rs(16)} color={Colors.primary} />
      <Text style={detailStyles.text}>{text}</Text>
    </View>
  );
}

const detailStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, marginBottom: Spacing.sm },
  text: { flex: 1, fontSize: FontSize.md, color: Colors.text, lineHeight: rf(20) },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, paddingTop: Spacing.md },

  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  title: { fontSize: FontSize.h1, fontWeight: '800', color: Colors.text },
  subtitle: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: rs(2) },
  headerIcon: {
    width: rs(48), height: rs(48), borderRadius: rs(24),
    backgroundColor: Colors.primaryLight,
    alignItems: 'center', justifyContent: 'center',
  },

  locationBox: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surface, borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? rs(13) : rs(10),
    marginBottom: Spacing.md, ...Shadow.sm,
  },
  locationInput: { flex: 1, fontSize: FontSize.base, color: Colors.text },

  modeRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.xs },
  modeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: Spacing.xs, paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    borderWidth: 1.5, borderColor: Colors.border,
  },
  modeBtnActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  modeText: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.textSecondary },
  modeTextActive: { color: Colors.primary },
  modeHint: { fontSize: FontSize.xs, color: Colors.textMuted, marginBottom: Spacing.md },

  chipRow: { gap: Spacing.sm, paddingBottom: Spacing.md },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: rs(4),
    paddingHorizontal: Spacing.md, paddingVertical: rs(7),
    borderRadius: Radius.full, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.textSecondary },
  chipTextActive: { color: '#fff' },

  sectionLabel: {
    fontSize: FontSize.xs, fontWeight: '700', color: Colors.textSecondary,
    textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: Spacing.sm,
  },
  presetRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.md },
  presetBtn: {
    paddingHorizontal: Spacing.md, paddingVertical: rs(7),
    borderRadius: Radius.full, backgroundColor: Colors.surface,
    borderWidth: 1, borderColor: Colors.border,
  },
  presetBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  presetText: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: '500' },
  presetTextActive: { color: '#fff', fontWeight: '600' },

  vibeInput: {
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? rs(12) : rs(10),
    fontSize: FontSize.md, color: Colors.text,
    borderWidth: 1, borderColor: Colors.border,
    marginBottom: Spacing.md,
  },

  filtersCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, gap: Spacing.md, marginBottom: Spacing.md, ...Shadow.sm,
  },
  radiusRow: { flexDirection: 'row', gap: Spacing.sm },
  radiusBtn: {
    paddingHorizontal: Spacing.sm, paddingVertical: rs(5),
    borderRadius: Radius.sm, backgroundColor: Colors.background,
    borderWidth: 1, borderColor: Colors.border,
  },
  radiusBtnActive: { backgroundColor: Colors.primaryLight, borderColor: Colors.primary },
  radiusText: { fontSize: FontSize.sm, color: Colors.textSecondary },
  radiusTextActive: { color: Colors.primary, fontWeight: '600' },
  asdRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  asdLabel: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  asdDot: { width: rs(8), height: rs(8), borderRadius: rs(4), backgroundColor: Colors.asd },
  asdText: { fontSize: FontSize.sm, color: Colors.text, fontWeight: '500' },

  searchBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    backgroundColor: Colors.primary, borderRadius: Radius.full,
    paddingVertical: Spacing.md, marginBottom: Spacing.lg,
    minHeight: rs(52), ...Shadow.md,
  },
  searchBtnText: { color: '#fff', fontSize: FontSize.lg, fontWeight: '700' },

  centred: { alignItems: 'center', padding: Spacing.xl, gap: Spacing.sm },
  centredTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text },
  centredText: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center' },
  retryBtn: {
    marginTop: Spacing.sm, backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm, borderRadius: Radius.full,
  },
  retryText: { color: '#fff', fontWeight: '600' },

  resultsSection: { gap: Spacing.sm },
  resultsSummary: { fontSize: FontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.sm },
  resultCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.sm, ...Shadow.sm,
  },
  resultIcon: {
    width: rs(48), height: rs(48), borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  resultInfo: { flex: 1, minWidth: 0 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: Spacing.xs, marginBottom: rs(2) },
  communityBadge: { backgroundColor: '#fef3c7', paddingHorizontal: rs(6), paddingVertical: rs(1), borderRadius: rs(4) },
  communityBadgeText: { fontSize: rs(10), fontWeight: '700', color: '#b45309' },
  aiBadge: {
    flexDirection: 'row', alignItems: 'center', gap: rs(3),
    backgroundColor: '#ede9fe', paddingHorizontal: rs(6), paddingVertical: rs(1), borderRadius: rs(4),
  },
  aiBadgeText: { fontSize: rs(10), fontWeight: '700', color: '#7c3aed' },
  aiWarnBox: {
    flexDirection: 'row', gap: Spacing.sm, alignItems: 'flex-start',
    backgroundColor: '#fffbeb', borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.sm,
  },
  aiWarnText: { flex: 1, fontSize: FontSize.xs, color: '#92400e', lineHeight: rf(17) },
  aiDisclaimer: {
    fontSize: FontSize.xs, color: Colors.textMuted, fontStyle: 'italic', marginBottom: Spacing.sm,
  },
  venueBadge: { backgroundColor: Colors.primaryLight, paddingHorizontal: rs(6), paddingVertical: rs(1), borderRadius: rs(4) },
  venueBadgeText: { fontSize: rs(10), fontWeight: '700', color: Colors.primary },
  typeTag: { fontSize: rs(10), color: Colors.textMuted, textTransform: 'capitalize' },
  resultName: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text },
  resultMetaText: { fontSize: FontSize.xs, color: Colors.primary, fontWeight: '500' },
  resultAddress: { fontSize: FontSize.xs, color: Colors.textSecondary },
  priceText: { fontSize: FontSize.xs, color: Colors.text, fontWeight: '600', marginTop: rs(2) },
  metaRow: { flexDirection: 'row', gap: Spacing.sm, alignItems: 'center', marginTop: rs(4), flexWrap: 'wrap' },
  metaChip: { flexDirection: 'row', alignItems: 'center', gap: rs(2) },
  metaChipText: { fontSize: FontSize.xs, color: Colors.text },
  openText: { fontSize: FontSize.xs, fontWeight: '600' },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' },
  modalPanel: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl, borderTopRightRadius: Radius.xl,
    paddingTop: Spacing.sm, paddingBottom: Spacing.xxl, maxHeight: '80%',
  },
  modalHandle: {
    width: rs(40), height: rs(4), borderRadius: rs(2),
    backgroundColor: Colors.border, alignSelf: 'center', marginBottom: Spacing.md,
  },
  modalImage: { width: '100%', height: rs(160), borderRadius: Radius.md, marginBottom: Spacing.md },
  modalTitle: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.text, marginBottom: Spacing.sm },
  modalDesc: { fontSize: FontSize.md, color: Colors.textSecondary, lineHeight: rf(21), marginBottom: Spacing.md },
  modalDetails: { marginBottom: Spacing.lg },
  modalCloseBtn: {
    backgroundColor: Colors.primary, borderRadius: Radius.full,
    paddingVertical: Spacing.md, alignItems: 'center',
  },
  modalCloseText: { color: '#fff', fontWeight: '700', fontSize: FontSize.base },
});
