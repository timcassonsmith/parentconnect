import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  TextInput, Alert, Platform, useWindowDimensions,
  Modal, Pressable,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useUserPreferences } from '../../context/UserPreferencesContext';
import SearchRadiusHint from '../../components/SearchRadiusHint';
import { DEFAULT_SEARCH_RADIUS_M } from '../../constants/searchRadius';
import { CATEGORIES } from '../../constants/categories';
import { Colors, Spacing, Radius, Shadow, FontSize, IconSize, TAB_BAR_HEIGHT } from '../../constants/theme';
import { rs, rf, isTablet, bp } from '../../constants/responsive';

const EVENT_TYPES = [
  { id: 'playgroup', label: 'Playgroup', icon: 'people', color: '#10b981' },
  { id: 'regular', label: 'Regular Event', icon: 'calendar', color: '#3b82f6' },
  { id: 'special', label: 'Special Event', icon: 'star', color: '#f59e0b' },
];

const WHY_ITEMS = [
  {
    icon: 'location',
    title: 'Location-Based',
    desc: 'Find services near you with accurate distance and navigation',
    color: Colors.primary,
    bg: Colors.primaryLight,
  },
  {
    icon: 'heart',
    title: 'ASD/ADHD Aware',
    desc: 'Filter for autism and ADHD-friendly services and environments',
    color: Colors.asd,
    bg: '#f3e8ff',
  },
  {
    icon: 'shield-checkmark',
    title: 'Verified Info',
    desc: 'AI-assisted profiles with real Google Places data',
    color: Colors.secondary,
    bg: '#fff7ed',
  },
  {
    icon: 'camera',
    title: 'Snap & Save',
    desc: "Photograph flyers and we'll extract all the details automatically",
    color: '#3b82f6',
    bg: '#eff6ff',
  },
];

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { defaultLocation, defaultSearchRadius } = useUserPreferences();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [location, setLocation] = useState(defaultLocation || '');
  const [sheetVisible, setSheetVisible] = useState(false);
  const radius = defaultSearchRadius || DEFAULT_SEARCH_RADIUS_M;

  useEffect(() => {
    if (defaultLocation && !location) setLocation(defaultLocation);
  }, [defaultLocation]);

  const tablet = width >= 768;
  const hPad = tablet ? rs(32) : rs(16);

  const handleCategoryPress = (categoryId: string) => {
    if (!location.trim()) {
      Alert.alert('Location Required', 'Please enter your suburb or city first.');
      return;
    }
    router.push({
      pathname: '/search',
      params: { categoryId, location, radius: String(radius) },
    });
  };

  const handleEventTypeSelect = async (eventType: string) => {
    setSheetVisible(false);
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Camera access is needed to snap event flyers.');
      return;
    }
    Alert.alert('Choose Source', 'Take a photo or choose from your gallery', [
      {
        text: 'Camera',
        onPress: async () => {
          const result = await ImagePicker.launchCameraAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.8,
          });
          if (!result.canceled)
            router.push({ pathname: '/snap', params: { imageUri: result.assets[0].uri, eventType } });
        },
      },
      {
        text: 'Gallery',
        onPress: async () => {
          const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            quality: 0.8,
          });
          if (!result.canceled)
            router.push({ pathname: '/snap', params: { imageUri: result.assets[0].uri, eventType } });
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  // On tablets, show categories in a 2-column grid
  const categoryCardWidth = tablet
    ? (width - hPad * 2 - Spacing.md) / 2
    : undefined;

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingHorizontal: hPad }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={styles.logoRow}>
            <Ionicons name="location" size={IconSize.md} color={Colors.primary} />
            <Text style={styles.logoText}>ParentConnect</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/settings')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            {user ? (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>{user.name?.charAt(0) || 'U'}</Text>
              </View>
            ) : (
              <Ionicons name="person-circle-outline" size={rs(32)} color={Colors.textSecondary} />
            )}
          </TouchableOpacity>
        </View>

        {/* ── Hero ── */}
        <View style={[styles.hero, tablet && styles.heroTablet]}>
          <Text style={[styles.heroTitle, tablet && styles.heroTitleTablet]}>
            {user
              ? `Hello, ${user.name?.split(' ')[0]}! 👋`
              : 'Find the best\nservices for\nyour child'}
          </Text>
          <Text style={[styles.heroSubtitle, tablet && styles.heroSubtitleTablet]}>
            Discover trusted medical care, fun activities, therapy services,
            and educational resources near you
          </Text>
        </View>

        {/* ── Location Input ── */}
        <View style={styles.locationBox}>
          <Ionicons name="location-outline" size={rs(20)} color={Colors.textSecondary} />
          <TextInput
            style={styles.locationInput}
            placeholder="Enter your suburb or city..."
            placeholderTextColor={Colors.textMuted}
            value={location}
            onChangeText={setLocation}
            returnKeyType="search"
            onSubmitEditing={() => {}} // prevent keyboard dismiss cancelling nav
          />
          {location.length > 0 && (
            <TouchableOpacity onPress={() => setLocation('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close-circle" size={rs(18)} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>

        {location.trim() ? (
          <>
            <SearchRadiusHint radiusMeters={radius} />
            <Text style={styles.locationHint}>
              Now select a category below to find services in{' '}
              <Text style={styles.locationHintBold}>"{location}"</Text>
            </Text>
          </>
        ) : null}

        {/* What's On CTA */}
        <TouchableOpacity
          style={styles.whatsOnCard}
          onPress={() =>
            router.push({
              pathname: '/whats-on',
              params: location.trim() ? { location, radius: String(radius) } : {},
            })
          }
          activeOpacity={0.9}
        >
          <View style={styles.whatsOnIcon}>
            <Ionicons name="sparkles" size={rs(22)} color={Colors.primary} />
          </View>
          <View style={styles.whatsOnText}>
            <Text style={styles.whatsOnTitle}>What's On near you?</Text>
            <Text style={styles.whatsOnSubtitle}>
              Activity Planner — playgroups, outings & community events
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={rs(20)} color={Colors.primary} />
        </TouchableOpacity>

        {/* ── Categories ── */}
        <View style={[styles.categoriesSection, tablet && styles.categoriesSectionTablet]}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity
              key={cat.id}
              style={[styles.categoryCard, categoryCardWidth ? { width: categoryCardWidth } : null]}
              onPress={() => handleCategoryPress(cat.id)}
              activeOpacity={0.85}
            >
              <View style={[styles.categoryIcon, { backgroundColor: cat.bgColor }]}>
                <Ionicons name={cat.icon as any} size={tablet ? rs(32) : rs(26)} color={cat.color} />
              </View>
              <View style={styles.categoryInfo}>
                <Text style={styles.categoryName}>{cat.name}</Text>
                <Text style={styles.categoryDesc} numberOfLines={2}>{cat.description}</Text>
              </View>
              <Ionicons name="chevron-forward" size={rs(18)} color={Colors.textMuted} />
            </TouchableOpacity>
          ))}
        </View>

        {/* ── Why ParentConnect ── */}
        <View style={styles.whySection}>
          <Text style={styles.whyTitle}>Why ParentConnect?</Text>
          <Text style={styles.whySubtitle}>Everything you need to support your child's wellbeing</Text>
          <View style={[styles.whyGrid, tablet && styles.whyGridTablet]}>
            {WHY_ITEMS.map((item) => (
              <View key={item.title} style={[styles.whyCard, tablet && styles.whyCardTablet]}>
                <View style={[styles.whyIcon, { backgroundColor: item.bg }]}>
                  <Ionicons name={item.icon as any} size={rs(22)} color={item.color} />
                </View>
                <Text style={styles.whyCardTitle}>{item.title}</Text>
                <Text style={styles.whyCardDesc}>{item.desc}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ── Donate CTA ── */}
        <TouchableOpacity
          style={styles.donateCard}
          onPress={() => router.push('/donation')}
          activeOpacity={0.9}
        >
          <View style={styles.donateText}>
            <Text style={styles.donateTitle}>Support ParentConnect</Text>
            <Text style={styles.donateSubtitle}>Help us keep this resource free for families</Text>
          </View>
          <View style={styles.donateBtn}>
            <Text style={styles.donateBtnText}>Donate</Text>
          </View>
        </TouchableOpacity>

        <View style={{ height: TAB_BAR_HEIGHT + rs(20) }} />
      </ScrollView>

      {/* ── FAB — sits above the tab bar which already includes insets.bottom ── */}
      <TouchableOpacity
        style={[styles.fab, { bottom: rs(50) + insets.bottom + rs(12) }]}
        onPress={() => setSheetVisible(true)}
        activeOpacity={0.85}
      >
        <Ionicons name="add" size={rs(28)} color="#fff" />
      </TouchableOpacity>

      {/* ── Event Type Modal (replaces bottom sheet) ── */}
      <Modal
        visible={sheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setSheetVisible(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setSheetVisible(false)}>
          <Pressable style={[styles.sheetPanel, { paddingHorizontal: hPad }]}>
            {/* drag handle */}
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Add an Event</Text>
            <Text style={styles.sheetSubtitle}>What type of event are you sharing?</Text>
            {EVENT_TYPES.map((et) => (
              <TouchableOpacity
                key={et.id}
                style={styles.eventTypeBtn}
                onPress={() => handleEventTypeSelect(et.id)}
              >
                <View style={[styles.eventTypeIcon, { backgroundColor: et.color + '20' }]}>
                  <Ionicons name={et.icon as any} size={rs(22)} color={et.color} />
                </View>
                <Text style={styles.eventTypeLabel}>{et.label}</Text>
                <Ionicons name="chevron-forward" size={rs(18)} color={Colors.textMuted} />
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setSheetVisible(false)}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1 },

  // ── Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  logoRow: { flexDirection: 'row', alignItems: 'center', gap: rs(6) },
  logoText: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text },
  avatarPlaceholder: {
    width: rs(36), height: rs(36), borderRadius: rs(18),
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontWeight: '700', fontSize: FontSize.md },

  // ── Hero
  hero: { paddingVertical: Spacing.lg },
  heroTablet: { paddingVertical: Spacing.xl, alignItems: 'flex-start' },
  heroTitle: {
    fontSize: rf(30),
    fontWeight: '800',
    color: Colors.text,
    lineHeight: rf(38),
    marginBottom: Spacing.sm,
  },
  heroTitleTablet: { fontSize: rf(40), lineHeight: rf(50) },
  heroSubtitle: { fontSize: FontSize.base, color: Colors.textSecondary, lineHeight: rf(22) },
  heroSubtitleTablet: { fontSize: FontSize.lg, maxWidth: 520 },

  // ── Location
  locationBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.full,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? rs(14) : rs(10),
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
    ...Shadow.sm,
  },
  locationInput: { flex: 1, fontSize: FontSize.base, color: Colors.text, minHeight: rs(22) },
  locationHint: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  locationHintBold: { color: Colors.primary, fontWeight: '700' },

  whatsOnCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.lg, padding: Spacing.md,
    marginBottom: Spacing.lg,
    borderWidth: 1, borderColor: Colors.primary + '30',
    ...Shadow.sm,
  },
  whatsOnIcon: {
    width: rs(44), height: rs(44), borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    alignItems: 'center', justifyContent: 'center',
  },
  whatsOnText: { flex: 1 },
  whatsOnTitle: { fontSize: FontSize.base, fontWeight: '700', color: Colors.text },
  whatsOnSubtitle: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: rs(2) },

  // ── Categories
  categoriesSection: { gap: Spacing.md, marginBottom: Spacing.xl },
  categoriesSectionTablet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  categoryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    gap: Spacing.md,
    ...Shadow.sm,
  },
  categoryIcon: {
    width: rs(60), height: rs(60), borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  categoryInfo: { flex: 1, minWidth: 0 },
  categoryName: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.text, marginBottom: rs(2) },
  categoryDesc: { fontSize: FontSize.sm, color: Colors.textSecondary, lineHeight: rf(18) },

  // ── Why section
  whySection: { marginBottom: Spacing.xl },
  whyTitle: { fontSize: FontSize.h2, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  whySubtitle: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: rs(4),
    marginBottom: Spacing.lg,
  },
  whyGrid: { gap: Spacing.md },
  whyGridTablet: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  whyCard: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    ...Shadow.sm,
  },
  whyCardTablet: { flex: 1, minWidth: rs(200) },
  whyIcon: {
    width: rs(44), height: rs(44), borderRadius: Radius.md,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  whyCardTitle: { fontSize: FontSize.base, fontWeight: '700', color: Colors.text, marginBottom: rs(4) },
  whyCardDesc: { fontSize: FontSize.sm, color: Colors.textSecondary, lineHeight: rf(18) },

  // ── Donate CTA
  donateCard: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
    ...Shadow.md,
  },
  donateText: { flex: 1, marginRight: Spacing.md },
  donateTitle: { fontSize: FontSize.lg, fontWeight: '700', color: '#fff', marginBottom: rs(2) },
  donateSubtitle: { fontSize: FontSize.xs, color: 'rgba(255,255,255,0.85)' },
  donateBtn: {
    backgroundColor: '#fff',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    flexShrink: 0,
  },
  donateBtnText: { color: Colors.primary, fontWeight: '700', fontSize: FontSize.sm },

  // ── FAB
  fab: {
    position: 'absolute',
    right: Spacing.lg,
    width: rs(56), height: rs(56),
    borderRadius: rs(28),
    backgroundColor: Colors.primary,
    alignItems: 'center', justifyContent: 'center',
    ...Shadow.lg,
  },

  // ── Modal bottom sheet
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheetPanel: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
    gap: Spacing.md,
  },
  sheetHandle: {
    width: rs(40), height: rs(4), borderRadius: rs(2),
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.sm,
  },
  sheetTitle: { fontSize: FontSize.h3, fontWeight: '800', color: Colors.text },
  sheetSubtitle: { fontSize: FontSize.md, color: Colors.textSecondary },
  eventTypeBtn: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
    minHeight: rs(60),
  },
  eventTypeIcon: {
    width: rs(44), height: rs(44), borderRadius: Radius.sm,
    alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  eventTypeLabel: { flex: 1, fontSize: FontSize.base, fontWeight: '600', color: Colors.text },
  cancelBtn: {
    backgroundColor: Colors.background,
    borderRadius: Radius.md,
    padding: Spacing.md,
    alignItems: 'center',
    marginTop: Spacing.xs,
  },
  cancelBtnText: { fontSize: FontSize.base, color: Colors.textSecondary, fontWeight: '600' },
});
