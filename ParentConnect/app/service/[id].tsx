import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  ActivityIndicator, Linking, Alert, useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, Doctor } from '../../api/client';
import { CATEGORIES } from '../../constants/categories';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../../constants/theme';
import { rs, rf } from '../../constants/responsive';

type TabId = 'details' | 'team';

export default function ServiceDetailScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ id: string; serviceData: string; category: string }>();
  const [activeTab, setActiveTab] = useState<TabId>('details');

  const tablet = width >= 768;
  const hPad = tablet ? rs(32) : rs(16);

  const service = params.serviceData ? JSON.parse(params.serviceData) : null;
  const category = CATEGORIES.find((c) => c.id === params.category);
  const isTherapy = params.category === 'therapy';
  const isMedical = params.category === 'medical';
  const showTeamTab = isMedical || isTherapy;
  const teamLabel = isTherapy ? 'Our Therapists' : 'Our Doctors';

  const { data: teamData, isFetching: teamLoading } = useQuery({
    queryKey: ['team', service?.place_id, params.category],
    queryFn: () =>
      isTherapy ? api.getTherapists(service.place_id) : api.getDoctors(service.place_id),
    enabled: activeTab === 'team' && showTeamTab && !!service?.place_id,
    staleTime: 1000 * 60 * 10,
  });

  const teamList: Doctor[] = teamData?.doctors || teamData?.therapists || [];

  if (!service) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centred}>
          <Ionicons name="alert-circle-outline" size={rs(48)} color={Colors.error} />
          <Text style={styles.centredTitle}>Service not found</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.linkText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingHorizontal: hPad }]}>
        <TouchableOpacity
          onPress={() => router.back()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="arrow-back" size={rs(22)} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>{service.name}</Text>
        <TouchableOpacity
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => {
            const q = encodeURIComponent(`${service.name} ${service.address}`);
            Linking.openURL(`https://maps.google.com/?q=${q}`);
          }}
        >
          <Ionicons name="navigate" size={rs(22)} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* ── Hero Banner ── */}
      <View style={[styles.hero, { backgroundColor: category?.bgColor || Colors.primaryLight, paddingHorizontal: hPad }]}>
        <View style={[styles.heroIcon, { backgroundColor: (category?.color || Colors.primary) + '20' }]}>
          <Ionicons name={(category?.icon as any) || 'business'} size={rs(38)} color={category?.color || Colors.primary} />
        </View>
        <View style={styles.heroInfo}>
          <Text style={styles.heroName}>{service.name}</Text>
          <Text style={styles.heroAddress}>{service.address}</Text>
          <View style={styles.heroMeta}>
            {service.rating != null && (
              <View style={styles.metaBadge}>
                <Ionicons name="star" size={rs(13)} color="#f59e0b" />
                <Text style={styles.metaBadgeText}>{service.rating.toFixed(1)}</Text>
                {service.user_ratings_total != null && (
                  <Text style={styles.metaBadgeCount}>({service.user_ratings_total})</Text>
                )}
              </View>
            )}
            <View style={styles.metaBadge}>
              <Ionicons name="walk" size={rs(13)} color={Colors.textSecondary} />
              <Text style={styles.metaBadgeText}>
                {service.distance_meters < 1000
                  ? `${service.distance_meters}m`
                  : `${(service.distance_meters / 1000).toFixed(1)}km`}
              </Text>
            </View>
            {service.open_now != null && (
              <View style={[
                styles.openBadge,
                { backgroundColor: service.open_now ? '#dcfce7' : '#fee2e2' },
              ]}>
                <Text style={[styles.openText, { color: service.open_now ? '#16a34a' : '#dc2626' }]}>
                  {service.open_now ? 'Open Now' : 'Closed'}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* ── Actions ── */}
      <View style={[styles.actions, { paddingHorizontal: hPad }]}>
        {ACTION_BTNS.map((btn) => (
          <TouchableOpacity
            key={btn.label}
            style={styles.actionBtn}
            onPress={() => {
              const q = encodeURIComponent(`${service.name} ${service.address}`);
              if (btn.label === 'Directions') {
                Linking.openURL(`https://maps.google.com/?q=${q}`);
              } else if (btn.label === 'Website') {
                Linking.openURL(`https://www.google.com/search?q=${q}`);
              } else {
                Alert.alert(btn.label, `Search "${service.name}" to find contact details.`);
              }
            }}
          >
            <Ionicons name={btn.icon as any} size={rs(20)} color={Colors.primary} />
            <Text style={styles.actionBtnText}>{btn.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* ── Tabs ── */}
      {showTeamTab && (
        <View style={styles.tabs}>
          {(['details', 'team'] as TabId[]).map((tab) => (
            <TouchableOpacity
              key={tab}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
              onPress={() => setActiveTab(tab)}
            >
              <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                {tab === 'details' ? 'Details' : teamLabel}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* ── Content ── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingHorizontal: hPad }]}
      >
        {activeTab === 'details' && (
          <View style={[styles.detailsGrid, tablet && styles.detailsGridTablet]}>
            <DetailRow icon="location" label="Address" value={service.address} />
            <DetailRow icon="business" label="Category" value={service.subcategory} />
            {service.open_now != null && (
              <DetailRow
                icon="time"
                label="Status"
                value={service.open_now ? 'Open Now' : 'Closed'}
                valueColor={service.open_now ? Colors.success : Colors.error}
              />
            )}
            <View style={styles.placeIdBox}>
              <Text style={styles.placeIdLabel}>Google Place ID</Text>
              <Text style={styles.placeIdValue} numberOfLines={1}>{service.place_id}</Text>
            </View>
          </View>
        )}

        {activeTab === 'team' && (
          <View>
            {teamLoading ? (
              <View style={styles.centred}>
                <ActivityIndicator color={Colors.primary} size="large" />
                <Text style={styles.centredText}>
                  Generating {isTherapy ? 'therapist' : 'doctor'} profiles...
                </Text>
              </View>
            ) : teamList.length === 0 ? (
              <View style={styles.centred}>
                <Ionicons name="people-outline" size={rs(48)} color={Colors.textMuted} />
                <Text style={styles.centredText}>No profiles available</Text>
              </View>
            ) : (
              <View style={[styles.teamGrid, tablet && styles.teamGridTablet]}>
                {teamList.map((member, i) => (
                  <TeamCard key={i} member={member} tablet={tablet} />
                ))}
                <View style={styles.aiDisclaimer}>
                  <Ionicons name="information-circle-outline" size={rs(14)} color={Colors.textMuted} />
                  <Text style={styles.aiDisclaimerText}>
                    Profiles are AI-generated for illustrative purposes. Contact the practice directly for accurate information.
                  </Text>
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const ACTION_BTNS = [
  { label: 'Directions', icon: 'navigate-circle' },
  { label: 'Call', icon: 'call' },
  { label: 'Website', icon: 'globe' },
  { label: 'Share', icon: 'share-social' },
];

function DetailRow({ icon, label, value, valueColor }: {
  icon: string; label: string; value: string; valueColor?: string;
}) {
  return (
    <View style={detailStyles.row}>
      <View style={detailStyles.iconBox}>
        <Ionicons name={icon as any} size={rs(18)} color={Colors.primary} />
      </View>
      <View style={detailStyles.info}>
        <Text style={detailStyles.label}>{label}</Text>
        <Text style={[detailStyles.value, valueColor ? { color: valueColor } : null]}>{value}</Text>
      </View>
    </View>
  );
}

function TeamCard({ member, tablet }: { member: Doctor; tablet: boolean }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <TouchableOpacity
      style={[teamStyles.card, tablet && teamStyles.cardTablet]}
      onPress={() => setExpanded(!expanded)}
      activeOpacity={0.9}
    >
      <View style={teamStyles.header}>
        <View style={teamStyles.avatar}>
          <Text style={teamStyles.avatarText}>{member.name?.charAt(0) || '?'}</Text>
        </View>
        <View style={teamStyles.nameBlock}>
          <Text style={teamStyles.name}>{member.name}</Text>
          <Text style={teamStyles.quals}>{member.qualifications}</Text>
          <View style={teamStyles.acceptingRow}>
            <View style={[teamStyles.dot, { backgroundColor: member.accepting_new_patients ? Colors.success : Colors.error }]} />
            <Text style={teamStyles.acceptingText}>
              {member.accepting_new_patients ? 'Accepting patients' : 'Not accepting patients'}
            </Text>
          </View>
        </View>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={rs(18)} color={Colors.textMuted} />
      </View>
      {expanded && (
        <View style={teamStyles.body}>
          <Text style={teamStyles.bio}>{member.bio}</Text>
          <View style={teamStyles.tags}>
            {member.specialties?.map((s) => (
              <View key={s} style={teamStyles.tag}>
                <Text style={teamStyles.tagText}>{s}</Text>
              </View>
            ))}
          </View>
          <Text style={teamStyles.meta}>{member.experience_years} years experience</Text>
          <Text style={teamStyles.meta}>Languages: {member.languages?.join(', ')}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const detailStyles = StyleSheet.create({
  row: {
    flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.md,
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.sm,
    ...Shadow.sm,
  },
  iconBox: {
    width: rs(36), height: rs(36), borderRadius: Radius.sm,
    backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  info: { flex: 1 },
  label: { fontSize: FontSize.xs, color: Colors.textMuted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: rs(2) },
  value: { fontSize: FontSize.md, color: Colors.text, fontWeight: '500' },
});

const teamStyles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.sm, ...Shadow.sm,
  },
  cardTablet: { flex: 1, minWidth: rs(260) },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md },
  avatar: {
    width: rs(48), height: rs(48), borderRadius: rs(24),
    backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: { color: '#fff', fontSize: FontSize.xl, fontWeight: '700' },
  nameBlock: { flex: 1, minWidth: 0 },
  name: { fontSize: FontSize.base, fontWeight: '700', color: Colors.text },
  quals: { fontSize: FontSize.xs, color: Colors.textSecondary },
  acceptingRow: { flexDirection: 'row', alignItems: 'center', gap: rs(4), marginTop: rs(2) },
  dot: { width: rs(6), height: rs(6), borderRadius: rs(3) },
  acceptingText: { fontSize: FontSize.xs, color: Colors.textSecondary },
  body: { marginTop: Spacing.md, gap: Spacing.sm },
  bio: { fontSize: FontSize.sm, color: Colors.textSecondary, lineHeight: rf(19) },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  tag: { backgroundColor: Colors.primaryLight, paddingHorizontal: rs(8), paddingVertical: rs(3), borderRadius: Radius.full },
  tagText: { fontSize: FontSize.xs, color: Colors.primary, fontWeight: '600' },
  meta: { fontSize: FontSize.xs, color: Colors.textMuted },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  centred: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  centredTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text },
  centredText: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center' },
  linkText: { color: Colors.primary, fontSize: FontSize.md },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  headerTitle: { flex: 1, fontSize: FontSize.lg, fontWeight: '700', color: Colors.text },

  hero: {
    flexDirection: 'row', gap: Spacing.md, paddingVertical: Spacing.lg, alignItems: 'center',
    flexWrap: 'wrap',
  },
  heroIcon: {
    width: rs(72), height: rs(72), borderRadius: Radius.lg,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  heroInfo: { flex: 1, minWidth: rs(180) },
  heroName: { fontSize: FontSize.h3, fontWeight: '800', color: Colors.text, marginBottom: rs(4) },
  heroAddress: { fontSize: FontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.sm },
  heroMeta: { flexDirection: 'row', gap: Spacing.md, flexWrap: 'wrap', alignItems: 'center' },
  metaBadge: { flexDirection: 'row', alignItems: 'center', gap: rs(4) },
  metaBadgeText: { fontSize: FontSize.sm, fontWeight: '700', color: Colors.text },
  metaBadgeCount: { fontSize: FontSize.xs, color: Colors.textMuted },
  openBadge: { paddingHorizontal: rs(8), paddingVertical: rs(2), borderRadius: Radius.sm },
  openText: { fontSize: FontSize.xs, fontWeight: '600' },

  actions: {
    flexDirection: 'row', justifyContent: 'space-around',
    paddingVertical: Spacing.sm,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  actionBtn: { alignItems: 'center', gap: rs(4), minWidth: rs(60), paddingVertical: rs(4) },
  actionBtnText: { fontSize: FontSize.xs, color: Colors.primary, fontWeight: '600' },

  tabs: {
    flexDirection: 'row',
    borderBottomWidth: 1, borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  tab: {
    flex: 1, paddingVertical: Spacing.md, alignItems: 'center',
    borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: Colors.primary },
  tabText: { fontSize: FontSize.md, color: Colors.textSecondary, fontWeight: '500' },
  tabTextActive: { color: Colors.primary, fontWeight: '700' },

  content: { paddingVertical: Spacing.md },

  detailsGrid: { gap: 0 },
  detailsGridTablet: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },

  placeIdBox: {
    backgroundColor: Colors.surface, borderRadius: Radius.md, padding: Spacing.md,
    marginBottom: Spacing.sm, ...Shadow.sm,
  },
  placeIdLabel: { fontSize: FontSize.xs, color: Colors.textMuted, textTransform: 'uppercase', marginBottom: rs(2) },
  placeIdValue: { fontSize: FontSize.xs, color: Colors.textSecondary, fontFamily: 'monospace' },

  teamGrid: { gap: 0 },
  teamGridTablet: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md, alignItems: 'flex-start' },

  aiDisclaimer: {
    flexDirection: 'row', gap: Spacing.sm, padding: Spacing.md,
    backgroundColor: '#fffbeb', borderRadius: Radius.md,
    alignItems: 'flex-start', marginTop: Spacing.sm,
  },
  aiDisclaimerText: { flex: 1, fontSize: FontSize.xs, color: Colors.textMuted, lineHeight: rf(17) },
});
