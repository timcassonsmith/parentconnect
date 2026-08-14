import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  TextInput, ActivityIndicator, Alert, Platform,
  useWindowDimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../api/client';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../../constants/theme';
import { rs, rf } from '../../constants/responsive';

type Tab = 'events' | 'settings' | 'apikeys' | 'donations';

interface AdminEvent {
  id: number; type: string; title: string; description: string;
  date: string; location: string; price: string;
  submitted_by: string; submitted_at: string; status: string;
}
interface Donation {
  id: number; user_id: string; amount: number;
  currency: string; status: string; created_at: string;
}

const API_KEY_FIELDS = [
  { key: 'tavily_key', label: 'Tavily API Key', secret: true, hint: 'Powers AI event/playgroup web search (1,000 free searches/month at tavily.com)' },
  { key: 'groq_key', label: 'Groq API Key', secret: true, hint: 'Structures AI search results + Snap & Save. Optional if using Ollama only.' },
  { key: 'google_places_key', label: 'Google Places API Key', secret: true },
  { key: 'stripe_secret_key', label: 'Stripe Secret Key', secret: true },
  { key: 'stripe_webhook_secret', label: 'Stripe Webhook Secret', secret: true },
];

const AI_PROVIDER_OPTIONS: { id: 'auto' | 'groq' | 'ollama'; label: string; desc: string }[] = [
  { id: 'auto', label: 'Auto', desc: 'Groq when key is set, otherwise Ollama' },
  { id: 'groq', label: 'Groq', desc: 'Cloud — free tier, good for device testing' },
  { id: 'ollama', label: 'Ollama', desc: 'Local — unlimited free dev on your PC' },
];

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'events', label: 'Events', icon: 'calendar' },
  { id: 'donations', label: 'Donations', icon: 'heart' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
  { id: 'apikeys', label: 'API Keys', icon: 'key' },
];

export default function AdminScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const qc = useQueryClient();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('events');
  const [cacheTtl, setCacheTtl] = useState('7');
  const [aiProvider, setAiProvider] = useState<'auto' | 'groq' | 'ollama'>('auto');
  const [ollamaBaseUrl, setOllamaBaseUrl] = useState('http://127.0.0.1:11434');
  const [ollamaModel, setOllamaModel] = useState('llama3.1:8b');
  const [groqModel, setGroqModel] = useState('llama-3.1-8b-instant');
  const [aiTesting, setAiTesting] = useState(false);
  const [apiKeys, setApiKeys] = useState<Record<string, string>>({});
  const [keysSaving, setKeysSaving] = useState(false);

  const tablet = width >= 768;
  const hPad = tablet ? rs(32) : rs(16);

  if (!user?.isAdmin) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.centred}>
          <Ionicons name="shield" size={rs(64)} color={Colors.error} />
          <Text style={styles.centredTitle}>Access Denied</Text>
          <Text style={styles.centredSubtitle}>Admin access is restricted to authorised accounts.</Text>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // ── Queries ──
  const { data: eventsData, isFetching: eventsLoading } = useQuery({
    queryKey: ['admin-events'],
    queryFn: api.getAllEvents,
    enabled: tab === 'events',
  });
  const { data: settingsData, isFetching: settingsLoading } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: api.getAdminSettings,
    enabled: tab === 'settings',
    onSuccess: (data: any) => {
      if (data?.default_cache_ttl_days) setCacheTtl(data.default_cache_ttl_days);
      if (data?.ai_provider === 'groq' || data?.ai_provider === 'ollama' || data?.ai_provider === 'auto') {
        setAiProvider(data.ai_provider);
      }
      if (data?.ollama_base_url) setOllamaBaseUrl(data.ollama_base_url);
      if (data?.ollama_model) setOllamaModel(data.ollama_model);
      if (data?.groq_model) setGroqModel(data.groq_model);
    },
  });
  const { data: apiKeysData, isFetching: apiKeysLoading } = useQuery({
    queryKey: ['admin-api-keys'],
    queryFn: api.getApiKeys,
    enabled: tab === 'apikeys',
    onSuccess: (data: any) => setApiKeys(data || {}),
  });
  const { data: donationsData, isFetching: donationsLoading } = useQuery({
    queryKey: ['admin-donations'],
    queryFn: api.getDonations,
    enabled: tab === 'donations',
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: number; status: string }) =>
      api.updateEventStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-events'] }),
  });

  const handleStatusChange = (event: AdminEvent, newStatus: string) => {
    Alert.alert(
      `${newStatus.charAt(0).toUpperCase() + newStatus.slice(1)} Event`,
      `Are you sure you want to ${newStatus} "${event.title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Confirm', onPress: () => updateStatus.mutate({ id: event.id, status: newStatus }) },
      ],
    );
  };

  const handleSaveSettings = async () => {
    try {
      await api.updateAdminSettings({
        default_cache_ttl_days: cacheTtl,
        ai_provider: aiProvider,
        ollama_base_url: ollamaBaseUrl.trim(),
        ollama_model: ollamaModel.trim(),
        groq_model: groqModel.trim(),
      });
      Alert.alert('Saved', 'Admin settings updated.');
    } catch { Alert.alert('Error', 'Could not save settings.'); }
  };

  const handleTestAi = async () => {
    setAiTesting(true);
    try {
      const result = await api.testAi();
      Alert.alert(
        'AI connection OK',
        `Provider: ${result.provider}\nResponse: ${result.response}`,
      );
    } catch (err: any) {
      Alert.alert('AI test failed', err.message || 'Could not reach Groq or Ollama.');
    } finally {
      setAiTesting(false);
    }
  };

  const handleSaveApiKeys = async () => {
    setKeysSaving(true);
    try {
      await api.updateApiKeys(apiKeys);
      Alert.alert('Saved', 'API keys saved (encrypted). Changes apply immediately.');
    } catch { Alert.alert('Error', 'Could not save API keys.'); }
    finally { setKeysSaving(false); }
  };

  const events: AdminEvent[] = eventsData?.events || [];
  const donations: Donation[] = donationsData?.donations || [];
  const totalDonated = donations.filter((d) => d.status === 'completed').reduce((s, d) => s + d.amount, 0);

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* ── Header ── */}
      <View style={[styles.header, { paddingHorizontal: hPad }]}>
        <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Ionicons name="arrow-back" size={rs(22)} color={Colors.text} />
        </TouchableOpacity>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Admin Portal</Text>
          <Text style={styles.headerSub} numberOfLines={1}>{user.email}</Text>
        </View>
        <View style={styles.adminBadge}>
          <Ionicons name="shield-checkmark" size={rs(16)} color={Colors.primary} />
        </View>
      </View>

      {/* ── Tab Bar ── */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabBarScroll}
        contentContainerStyle={[styles.tabBar, { paddingHorizontal: hPad }]}
      >
        {TABS.map((t) => (
          <TouchableOpacity
            key={t.id}
            style={[styles.tabItem, tab === t.id && styles.tabItemActive]}
            onPress={() => setTab(t.id)}
          >
            <Ionicons
              name={t.icon as any}
              size={rs(15)}
              color={tab === t.id ? Colors.primary : Colors.textMuted}
            />
            <Text style={[styles.tabLabel, tab === t.id && styles.tabLabelActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* ── Content ── */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingHorizontal: hPad }]}
        keyboardShouldPersistTaps="handled"
      >
        {/* Events */}
        {tab === 'events' && (
          <View>
            <Text style={styles.tabTitle}>Submitted Events</Text>
            {eventsLoading ? (
              <ActivityIndicator color={Colors.primary} style={styles.loader} />
            ) : events.length === 0 ? (
              <EmptyState icon="calendar-outline" message="No events submitted yet" />
            ) : (
              <View style={[styles.cardsGrid, tablet && styles.cardsGridTablet]}>
                {events.map((event) => (
                  <View key={event.id} style={[styles.eventCard, tablet && styles.eventCardTablet]}>
                    <View style={styles.eventCardHeader}>
                      <View style={styles.typeBadge}>
                        <Text style={styles.typeBadgeText}>{event.type || 'Event'}</Text>
                      </View>
                      <StatusBadge status={event.status} />
                    </View>
                    <Text style={styles.eventTitle}>{event.title || 'Untitled'}</Text>
                    {event.description ? (
                      <Text style={styles.eventDesc} numberOfLines={2}>{event.description}</Text>
                    ) : null}
                    <View style={styles.eventMeta}>
                      {event.date ? <MetaChip icon="calendar" value={event.date} /> : null}
                      {event.location ? <MetaChip icon="location" value={event.location} /> : null}
                      {event.price ? <MetaChip icon="pricetag" value={event.price} /> : null}
                    </View>
                    <Text style={styles.submitter}>
                      By: {event.submitted_by || 'Anonymous'} · {new Date(event.submitted_at).toLocaleDateString()}
                    </Text>
                    {event.status === 'pending' && (
                      <View style={styles.eventActions}>
                        <TouchableOpacity
                          style={styles.approveBtn}
                          onPress={() => handleStatusChange(event, 'approved')}
                        >
                          <Ionicons name="checkmark" size={rs(15)} color="#fff" />
                          <Text style={styles.approveBtnText}>Approve</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.rejectBtn}
                          onPress={() => handleStatusChange(event, 'rejected')}
                        >
                          <Ionicons name="close" size={rs(15)} color={Colors.error} />
                          <Text style={styles.rejectBtnText}>Reject</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Donations */}
        {tab === 'donations' && (
          <View>
            <Text style={styles.tabTitle}>Donation History</Text>
            {donationsLoading ? (
              <ActivityIndicator color={Colors.primary} style={styles.loader} />
            ) : donations.length === 0 ? (
              <EmptyState icon="heart-outline" message="No donations yet" />
            ) : (
              <View>
                <View style={styles.summaryCard}>
                  <View>
                    <Text style={styles.summaryLabel}>Total Received</Text>
                    <Text style={styles.summaryValue}>${totalDonated.toLocaleString()} AUD</Text>
                  </View>
                  <View>
                    <Text style={styles.summaryLabel}>Donations</Text>
                    <Text style={styles.summaryValue}>{donations.length}</Text>
                  </View>
                </View>
                {donations.map((d) => (
                  <View key={d.id} style={styles.donationRow}>
                    <View style={styles.donationInfo}>
                      <Text style={styles.donationUser}>{d.user_id || 'Anonymous'}</Text>
                      <Text style={styles.donationDate}>{new Date(d.created_at).toLocaleDateString()}</Text>
                    </View>
                    <View style={styles.donationRight}>
                      <Text style={styles.donationAmount}>${d.amount} AUD</Text>
                      <StatusBadge status={d.status} />
                    </View>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Settings */}
        {tab === 'settings' && (
          <View>
            <Text style={styles.tabTitle}>Admin Settings</Text>
            {settingsLoading ? (
              <ActivityIndicator color={Colors.primary} style={styles.loader} />
            ) : (
              <View style={styles.settingsCard}>
                <Text style={styles.fieldLabel}>Default Cache TTL (days)</Text>
                <Text style={styles.fieldDesc}>
                  How long search results are cached before re-fetching from Google Places
                </Text>
                <TextInput
                  style={styles.fieldInput}
                  value={cacheTtl}
                  onChangeText={setCacheTtl}
                  keyboardType="numeric"
                  placeholder="7"
                  placeholderTextColor={Colors.textMuted}
                />

                <View style={styles.sectionDivider} />
                <Text style={styles.sectionTitle}>AI extraction & event search</Text>
                <Text style={styles.fieldDesc}>
                  What's On uses Tavily (web search) + Groq/Ollama to find playgroups and events
                  Google Places cannot list. Tavily: 1,000 free searches/month at tavily.com.
                  Groq/Ollama structures results; Snap & Save uses the same AI stack.
                </Text>

                <Text style={styles.fieldLabel}>AI provider</Text>
                <View style={styles.providerRow}>
                  {AI_PROVIDER_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt.id}
                      style={[styles.providerChip, aiProvider === opt.id && styles.providerChipActive]}
                      onPress={() => setAiProvider(opt.id)}
                    >
                      <Text style={[styles.providerChipText, aiProvider === opt.id && styles.providerChipTextActive]}>
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <Text style={styles.fieldDesc}>{AI_PROVIDER_OPTIONS.find((o) => o.id === aiProvider)?.desc}</Text>

                <Text style={styles.fieldLabel}>Ollama base URL</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={ollamaBaseUrl}
                  onChangeText={setOllamaBaseUrl}
                  placeholder="http://127.0.0.1:11434"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={styles.fieldLabel}>Ollama model</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={ollamaModel}
                  onChangeText={setOllamaModel}
                  placeholder="llama3.1:8b"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <Text style={styles.fieldLabel}>Groq model</Text>
                <TextInput
                  style={styles.fieldInput}
                  value={groqModel}
                  onChangeText={setGroqModel}
                  placeholder="llama-3.1-8b-instant"
                  placeholderTextColor={Colors.textMuted}
                  autoCapitalize="none"
                  autoCorrect={false}
                />

                <TouchableOpacity
                  style={[styles.outlineBtn, aiTesting && { opacity: 0.6 }]}
                  onPress={handleTestAi}
                  disabled={aiTesting}
                >
                  {aiTesting ? (
                    <ActivityIndicator color={Colors.primary} size="small" />
                  ) : (
                    <>
                      <Ionicons name="flash-outline" size={rs(16)} color={Colors.primary} />
                      <Text style={styles.outlineBtnText}>Test AI connection</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity style={styles.saveBtn} onPress={handleSaveSettings}>
                  <Text style={styles.saveBtnText}>Save Settings</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        {/* API Keys */}
        {tab === 'apikeys' && (
          <View>
            <Text style={styles.tabTitle}>API Key Management</Text>
            <View style={styles.warningBox}>
              <Ionicons name="shield-checkmark" size={rs(15)} color="#166534" />
              <Text style={styles.warningText}>
                Keys are encrypted in Neon PostgreSQL using a server-side ENCRYPTION_KEY. Only admins
                signed in with Google can view or update them. Leave a field unchanged (masked)
                to keep the existing value. Database keys take priority over .env when set.
              </Text>
            </View>
            {apiKeysLoading ? (
              <ActivityIndicator color={Colors.primary} style={styles.loader} />
            ) : (
              <View style={[styles.settingsCard, tablet && styles.apiKeysGridTablet]}>
                {API_KEY_FIELDS.map((field) => (
                  <View key={field.key} style={[styles.apiKeyRow, tablet && styles.apiKeyRowTablet]}>
                    <Text style={styles.fieldLabel}>{field.label}</Text>
                    {'hint' in field && field.hint ? (
                      <Text style={styles.fieldDesc}>{field.hint}</Text>
                    ) : null}
                    <TextInput
                      style={styles.fieldInput}
                      value={apiKeys[`api_${field.key}`] || ''}
                      onChangeText={(v) =>
                        setApiKeys((prev) => ({ ...prev, [`api_${field.key}`]: v }))
                      }
                      placeholder={`Enter ${field.label}`}
                      placeholderTextColor={Colors.textMuted}
                      secureTextEntry={field.secret !== false}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                  </View>
                ))}
                <TouchableOpacity
                  style={[styles.saveBtn, keysSaving && { opacity: 0.6 }]}
                  onPress={handleSaveApiKeys}
                  disabled={keysSaving}
                >
                  {keysSaving ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.saveBtnText}>Save API Keys</Text>
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}

        <View style={{ height: rs(40) }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// ── Small sub-components ─────────────────────────────────────────────────────

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    pending: ['#fef9c3', '#854d0e'],
    approved: ['#dcfce7', '#166534'],
    rejected: ['#fee2e2', '#991b1b'],
    completed: ['#dcfce7', '#166534'],
  };
  const [bg, fg] = map[status] || [Colors.border, Colors.text];
  return (
    <View style={[sb.badge, { backgroundColor: bg }]}>
      <Text style={[sb.text, { color: fg }]}>{status}</Text>
    </View>
  );
}

function MetaChip({ icon, value }: { icon: string; value: string }) {
  return (
    <View style={mc.row}>
      <Ionicons name={icon as any} size={rs(11)} color={Colors.textMuted} />
      <Text style={mc.text} numberOfLines={1}>{value}</Text>
    </View>
  );
}

function EmptyState({ icon, message }: { icon: string; message: string }) {
  return (
    <View style={es.wrap}>
      <Ionicons name={icon as any} size={rs(48)} color={Colors.textMuted} />
      <Text style={es.text}>{message}</Text>
    </View>
  );
}

const sb = StyleSheet.create({
  badge: { paddingHorizontal: rs(8), paddingVertical: rs(2), borderRadius: Radius.full },
  text: { fontSize: FontSize.xs, fontWeight: '600', textTransform: 'capitalize' },
});
const mc = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: rs(3) },
  text: { fontSize: FontSize.xs, color: Colors.textMuted, maxWidth: rs(120) },
});
const es = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', padding: Spacing.xl, gap: Spacing.md },
  text: { fontSize: FontSize.md, color: Colors.textSecondary },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  centred: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.md, padding: Spacing.xl },
  centredTitle: { fontSize: FontSize.h2, fontWeight: '800', color: Colors.text },
  centredSubtitle: { fontSize: FontSize.md, color: Colors.textSecondary, textAlign: 'center' },
  backBtn: {
    backgroundColor: Colors.primary, paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm, borderRadius: Radius.full, marginTop: Spacing.md,
  },
  backBtnText: { color: '#fff', fontWeight: '700' },

  header: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  headerText: { flex: 1, minWidth: 0 },
  headerTitle: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.text },
  headerSub: { fontSize: FontSize.xs, color: Colors.textSecondary },
  adminBadge: {
    width: rs(36), height: rs(36), borderRadius: rs(18),
    backgroundColor: Colors.primaryLight, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },

  tabBarScroll: { backgroundColor: Colors.surface, borderBottomWidth: 1, borderBottomColor: Colors.border },
  tabBar: { flexDirection: 'row', gap: rs(4), paddingVertical: rs(4) },
  tabItem: {
    flexDirection: 'row', alignItems: 'center', gap: rs(5),
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm,
    borderRadius: Radius.full,
    minHeight: rs(38),
  },
  tabItemActive: { backgroundColor: Colors.primaryLight },
  tabLabel: { fontSize: FontSize.sm, color: Colors.textMuted },
  tabLabelActive: { color: Colors.primary, fontWeight: '600' },

  content: { paddingTop: Spacing.md },
  loader: { marginTop: rs(40) },
  tabTitle: { fontSize: FontSize.h3, fontWeight: '800', color: Colors.text, marginBottom: Spacing.md },

  // Events grid
  cardsGrid: { gap: 0 },
  cardsGridTablet: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  eventCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.md, marginBottom: Spacing.md, ...Shadow.sm,
  },
  eventCardTablet: { flex: 1, minWidth: rs(280) },
  eventCardHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: Spacing.sm },
  typeBadge: {
    backgroundColor: Colors.primaryLight, paddingHorizontal: rs(8), paddingVertical: rs(2), borderRadius: Radius.full,
  },
  typeBadgeText: { fontSize: FontSize.xs, color: Colors.primary, fontWeight: '600', textTransform: 'capitalize' },
  eventTitle: { fontSize: FontSize.base, fontWeight: '700', color: Colors.text, marginBottom: rs(4) },
  eventDesc: { fontSize: FontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.sm },
  eventMeta: { flexDirection: 'row', gap: Spacing.sm, flexWrap: 'wrap', marginBottom: Spacing.sm },
  submitter: { fontSize: FontSize.xs, color: Colors.textMuted, marginBottom: Spacing.sm },
  eventActions: { flexDirection: 'row', gap: Spacing.sm },
  approveBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rs(4),
    backgroundColor: Colors.success, borderRadius: Radius.md,
    paddingVertical: Spacing.sm, minHeight: rs(40),
  },
  approveBtnText: { color: '#fff', fontWeight: '700', fontSize: FontSize.sm },
  rejectBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rs(4),
    backgroundColor: '#fee2e2', borderRadius: Radius.md,
    paddingVertical: Spacing.sm, minHeight: rs(40),
  },
  rejectBtnText: { color: Colors.error, fontWeight: '700', fontSize: FontSize.sm },

  // Donations
  summaryCard: {
    flexDirection: 'row', justifyContent: 'space-around',
    backgroundColor: Colors.primaryLight, borderRadius: Radius.md,
    padding: Spacing.lg, marginBottom: Spacing.md,
  },
  summaryLabel: { fontSize: FontSize.xs, color: Colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
  summaryValue: { fontSize: FontSize.h3, fontWeight: '800', color: Colors.primary },
  donationRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.sm, ...Shadow.sm,
  },
  donationInfo: { gap: rs(2) },
  donationUser: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.text },
  donationDate: { fontSize: FontSize.xs, color: Colors.textMuted },
  donationRight: { alignItems: 'flex-end', gap: rs(4) },
  donationAmount: { fontSize: FontSize.base, fontWeight: '700', color: Colors.primary },

  // Settings / API keys shared
  settingsCard: {
    backgroundColor: Colors.surface, borderRadius: Radius.lg,
    padding: Spacing.lg, gap: Spacing.md, ...Shadow.sm,
  },
  apiKeysGridTablet: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start',
  },
  apiKeyRow: { gap: Spacing.xs },
  apiKeyRowTablet: { width: '48%' },
  fieldLabel: { fontSize: FontSize.sm, fontWeight: '700', color: Colors.text },
  fieldDesc: { fontSize: FontSize.sm, color: Colors.textSecondary },
  fieldInput: {
    borderWidth: 1, borderColor: Colors.border, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? rs(12) : rs(8),
    fontSize: FontSize.md, color: Colors.text, minHeight: rs(46),
  },
  warningBox: {
    flexDirection: 'row', gap: Spacing.sm,
    backgroundColor: '#fffbeb', borderRadius: Radius.md,
    padding: Spacing.md, marginBottom: Spacing.md, alignItems: 'flex-start',
  },
  warningText: { flex: 1, fontSize: FontSize.xs, color: '#92400e', lineHeight: rf(17) },
  sectionDivider: {
    height: 1, backgroundColor: Colors.border, marginVertical: Spacing.sm,
  },
  sectionTitle: { fontSize: FontSize.base, fontWeight: '800', color: Colors.text },
  providerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  providerChip: {
    paddingHorizontal: Spacing.md, paddingVertical: rs(8),
    borderRadius: Radius.full, borderWidth: 1, borderColor: Colors.border,
    backgroundColor: Colors.background,
  },
  providerChipActive: { borderColor: Colors.primary, backgroundColor: Colors.primaryLight },
  providerChipText: { fontSize: FontSize.sm, color: Colors.textSecondary, fontWeight: '600' },
  providerChipTextActive: { color: Colors.primary },
  outlineBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    borderWidth: 1, borderColor: Colors.primary, borderRadius: Radius.full,
    paddingVertical: Spacing.sm, minHeight: rs(46),
  },
  outlineBtnText: { color: Colors.primary, fontWeight: '700', fontSize: FontSize.sm },
  saveBtn: {
    backgroundColor: Colors.primary, borderRadius: Radius.full,
    paddingVertical: Spacing.sm, alignItems: 'center', justifyContent: 'center',
    minHeight: rs(46),
  },
  saveBtnText: { color: '#fff', fontWeight: '700', fontSize: FontSize.base },
});
