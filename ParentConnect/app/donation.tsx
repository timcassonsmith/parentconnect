import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, TextInput,
  Alert, ActivityIndicator, Linking, Platform, ScrollView,
  useWindowDimensions, KeyboardAvoidingView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { api } from '../api/client';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../constants/theme';
import { rs, rf } from '../constants/responsive';

const PRESET_AMOUNTS = [5, 10, 25, 50, 100];

export default function DonationScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { width } = useWindowDimensions();
  const [selectedAmount, setSelectedAmount] = useState<number | null>(10);
  const [customAmount, setCustomAmount] = useState('');
  const [loading, setLoading] = useState(false);

  const tablet = width >= 768;
  const hPad = tablet ? rs(40) : rs(24);
  const maxWidth = tablet ? 520 : undefined;

  const finalAmount = customAmount ? parseInt(customAmount, 10) : (selectedAmount ?? 0);

  const handleDonate = async () => {
    if (!finalAmount || finalAmount < 1) {
      Alert.alert('Invalid Amount', 'Please select or enter a donation amount.');
      return;
    }
    setLoading(true);
    try {
      const result = await api.createDonation(finalAmount, user?.email);
      if (result.url) {
        await Linking.openURL(result.url);
        router.back();
      }
    } catch (e: any) {
      Alert.alert('Error', e?.response?.data?.detail || 'Could not process donation. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, { paddingHorizontal: hPad }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={maxWidth ? { maxWidth, alignSelf: 'center', width: '100%' } : undefined}>
            {/* Close */}
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={() => router.back()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={rs(24)} color={Colors.text} />
            </TouchableOpacity>

            {/* Hero */}
            <View style={styles.hero}>
              <View style={styles.heroIcon}>
                <Ionicons name="heart" size={rs(44)} color={Colors.secondary} />
              </View>
              <Text style={styles.heroTitle}>Support ParentConnect</Text>
              <Text style={styles.heroSubtitle}>
                Your donation helps keep this resource free for all families, funds AI-powered
                search, and supports ongoing development.
              </Text>
            </View>

            {/* Impact row — wraps on small screens */}
            <View style={styles.impactRow}>
              {IMPACT_ITEMS.map((item) => (
                <View key={item.amount} style={styles.impactCard}>
                  <Text style={styles.impactAmount}>${item.amount}</Text>
                  <Text style={styles.impactDesc}>{item.desc}</Text>
                </View>
              ))}
            </View>

            {/* Amount selector */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Choose Amount (AUD)</Text>

              {/* Preset grid — 3 cols on small phone, 5 on wider */}
              <View style={[styles.presetGrid, width < 360 && styles.presetGridSmall]}>
                {PRESET_AMOUNTS.map((amt) => (
                  <TouchableOpacity
                    key={amt}
                    style={[
                      styles.presetBtn,
                      selectedAmount === amt && !customAmount && styles.presetBtnActive,
                    ]}
                    onPress={() => {
                      setSelectedAmount(amt);
                      setCustomAmount('');
                    }}
                  >
                    <Text style={[
                      styles.presetText,
                      selectedAmount === amt && !customAmount && styles.presetTextActive,
                    ]}>
                      ${amt}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Custom amount */}
              <View style={[styles.customBox, customAmount && styles.customBoxActive]}>
                <Text style={styles.customPrefix}>$</Text>
                <TextInput
                  style={styles.customInput}
                  placeholder="Custom amount"
                  placeholderTextColor={Colors.textMuted}
                  keyboardType="numeric"
                  value={customAmount}
                  onChangeText={(v) => {
                    setCustomAmount(v);
                    setSelectedAmount(null);
                  }}
                />
                <Text style={styles.customSuffix}>AUD</Text>
              </View>
            </View>

            {/* Donate button */}
            <TouchableOpacity
              style={[styles.donateBtn, loading && styles.donateBtnDisabled]}
              onPress={handleDonate}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="heart" size={rs(20)} color="#fff" />
                  <Text style={styles.donateBtnText}>
                    Donate ${finalAmount || '...'} AUD
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.secureRow}>
              <Ionicons name="lock-closed" size={rs(13)} color={Colors.textMuted} />
              <Text style={styles.secureText}>Secure payment powered by Stripe</Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const IMPACT_ITEMS = [
  { amount: 5, desc: '100 searches' },
  { amount: 25, desc: '1 week uptime' },
  { amount: 100, desc: '1 month dev' },
];

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1, paddingTop: Spacing.md, paddingBottom: rs(40) },

  closeBtn: { alignSelf: 'flex-end', padding: rs(4), marginBottom: Spacing.sm },

  hero: { alignItems: 'center', gap: Spacing.md, marginBottom: Spacing.xl },
  heroIcon: {
    width: rs(80), height: rs(80), borderRadius: rs(40),
    backgroundColor: '#fff7ed', alignItems: 'center', justifyContent: 'center',
    ...Shadow.sm,
  },
  heroTitle: { fontSize: FontSize.h2, fontWeight: '800', color: Colors.text, textAlign: 'center' },
  heroSubtitle: {
    fontSize: FontSize.md, color: Colors.textSecondary,
    textAlign: 'center', lineHeight: rf(21),
  },

  impactRow: {
    flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.xl,
    flexWrap: 'wrap',
  },
  impactCard: {
    flex: 1, minWidth: rs(80),
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    padding: Spacing.md, alignItems: 'center', gap: rs(4),
    ...Shadow.sm,
  },
  impactAmount: { fontSize: FontSize.xl, fontWeight: '800', color: Colors.primary },
  impactDesc: { fontSize: FontSize.xs, color: Colors.textSecondary, textAlign: 'center' },

  section: { marginBottom: Spacing.xl, gap: Spacing.md },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.text },

  // Preset buttons — fill row, wrapping naturally
  presetGrid: {
    flexDirection: 'row', flexWrap: 'nowrap', gap: Spacing.sm,
  },
  presetGridSmall: { flexWrap: 'wrap' },
  presetBtn: {
    flex: 1, minWidth: rs(50),
    paddingVertical: Spacing.sm,
    borderRadius: Radius.md, backgroundColor: Colors.surface,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: Colors.border,
    minHeight: rs(46),
  },
  presetBtnActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  presetText: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.text },
  presetTextActive: { color: '#fff' },

  customBox: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: Colors.surface, borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    borderWidth: 1.5, borderColor: Colors.border,
    minHeight: rs(52),
  },
  customBoxActive: { borderColor: Colors.primary },
  customPrefix: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.textSecondary, marginRight: rs(4) },
  customInput: {
    flex: 1, fontSize: FontSize.xl, color: Colors.text, fontWeight: '700',
    paddingVertical: Platform.OS === 'ios' ? rs(14) : rs(10),
  },
  customSuffix: { fontSize: FontSize.sm, color: Colors.textMuted, fontWeight: '500' },

  donateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    backgroundColor: Colors.secondary, borderRadius: Radius.full,
    paddingVertical: Spacing.md, marginBottom: Spacing.md,
    minHeight: rs(56),
    ...Shadow.md,
  },
  donateBtnDisabled: { opacity: 0.6 },
  donateBtnText: { color: '#fff', fontSize: FontSize.xl, fontWeight: '800' },

  secureRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: rs(4) },
  secureText: { fontSize: FontSize.xs, color: Colors.textMuted },
});
