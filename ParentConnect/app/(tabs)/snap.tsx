import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  TextInput, Image, Alert, ActivityIndicator, Platform,
  KeyboardAvoidingView, useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api, EventData } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { Colors, Spacing, Radius, Shadow, FontSize } from '../../constants/theme';
import { rs, rf } from '../../constants/responsive';

export default function SnapScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { width, height } = useWindowDimensions();
  const params = useLocalSearchParams<{ imageUri?: string; eventType?: string }>();

  const tablet = width >= 768;
  const hPad = tablet ? rs(32) : rs(16);
  const imageHeight = Math.round(height * 0.27); // ~27% of screen height

  const [imageUri, setImageUri] = useState(params.imageUri || '');
  const [eventType] = useState(params.eventType || 'regular');
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [manualMode, setManualMode] = useState(false);

  const [formData, setFormData] = useState<EventData>({
    type: eventType,
    title: '',
    description: '',
    date: '',
    day_of_week: '',
    start_time: '',
    end_time: '',
    location: '',
    price: '',
    image_url: '',
  });

  useEffect(() => {
    if (imageUri && !manualMode) {
      processImage();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageUri]);

  const processImage = async () => {
    setProcessing(true);
    try {
      const result = await api.submitEvent(imageUri, eventType);
      if (result.success) {
        setFormData({ ...result.data, type: eventType });
      } else {
        Alert.alert(
          'Could not read image',
          result.message || 'No text was found. Please enter details manually.',
          [{ text: 'OK', onPress: () => setManualMode(true) }],
        );
      }
    } catch {
      Alert.alert('Error', 'Failed to process image. Please enter details manually.');
      setManualMode(true);
    } finally {
      setProcessing(false);
    }
  };

  const pickImage = async () => {
    Alert.alert('Choose Source', '', [
      {
        text: 'Camera',
        onPress: async () => {
          const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
          if (!result.canceled) {
            setImageUri(result.assets[0].uri);
            setManualMode(false);
          }
        },
      },
      {
        text: 'Gallery',
        onPress: async () => {
          const result = await ImagePicker.launchImageLibraryAsync({ quality: 0.8 });
          if (!result.canceled) {
            setImageUri(result.assets[0].uri);
            setManualMode(false);
          }
        },
      },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const handleSave = async () => {
    if (!formData.title?.trim()) {
      Alert.alert('Required', 'Please enter a title for this event.');
      return;
    }
    setSaving(true);
    try {
      await api.confirmEvent({ ...formData, user_id: user?.email });
      Alert.alert(
        'Submitted!',
        'Your event has been submitted for review.',
        [{ text: 'Great!', onPress: () => router.back() }],
      );
    } catch {
      Alert.alert('Error', 'Could not save event. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const update = (field: keyof EventData, value: string) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : rs(20)}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, { paddingHorizontal: hPad }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* ── Header ── */}
          <View style={styles.header}>
            <TouchableOpacity
              onPress={() => router.back()}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="arrow-back" size={rs(22)} color={Colors.text} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Snap & Save</Text>
            <View style={{ width: rs(30) }} />
          </View>

          {/* ── Image Box ── */}
          <TouchableOpacity
            style={[styles.imageBox, { height: imageHeight }]}
            onPress={pickImage}
            activeOpacity={0.85}
          >
            {imageUri ? (
              <Image source={{ uri: imageUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <View style={styles.imagePlaceholder}>
                <Ionicons name="camera-outline" size={rs(44)} color={Colors.textMuted} />
                <Text style={styles.imagePlaceholderText}>
                  Tap to photograph an event flyer
                </Text>
              </View>
            )}
            <View style={styles.imageEditBtn}>
              <Ionicons name="camera" size={rs(15)} color="#fff" />
            </View>
          </TouchableOpacity>

          {/* ── Processing Banner ── */}
          {processing && (
            <View style={styles.processingCard}>
              <ActivityIndicator color={Colors.primary} size="small" />
              <View>
                <Text style={styles.processingTitle}>Reading your flyer...</Text>
                <Text style={styles.processingSubtitle}>AI is extracting event details</Text>
              </View>
            </View>
          )}

          {/* ── Manual Mode Toggle ── */}
          {!processing && imageUri && (
            <TouchableOpacity
              style={styles.manualToggle}
              onPress={() => setManualMode(!manualMode)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons
                name={manualMode ? 'checkmark-circle' : 'create-outline'}
                size={rs(15)}
                color={Colors.primary}
              />
              <Text style={styles.manualToggleText}>
                {manualMode ? 'AI extraction disabled – manual mode' : 'Edit details manually'}
              </Text>
            </TouchableOpacity>
          )}

          {/* ── Form ── */}
          {(!processing || manualMode) && (
            <View style={styles.form}>
              <Text style={styles.formTitle}>Event Details</Text>
              <Text style={styles.formSubtitle}>
                {manualMode ? 'Enter the event details below' : 'Review and edit the extracted details'}
              </Text>

              <FormField
                label="Event Title *"
                value={formData.title || ''}
                onChangeText={(v) => update('title', v)}
                placeholder="e.g. Sensory Playgroup Morning"
              />
              <FormField
                label="Description"
                value={formData.description || ''}
                onChangeText={(v) => update('description', v)}
                placeholder="What is this event about?"
                multiline
              />

              {/* Date + Day side-by-side on any screen wide enough */}
              <View style={[styles.row, width < 360 && styles.rowStacked]}>
                <View style={styles.rowItem}>
                  <FormField
                    label="Date"
                    value={formData.date || ''}
                    onChangeText={(v) => update('date', v)}
                    placeholder="e.g. 15 July 2025"
                  />
                </View>
                <View style={styles.rowItem}>
                  <FormField
                    label="Day"
                    value={formData.day_of_week || ''}
                    onChangeText={(v) => update('day_of_week', v)}
                    placeholder="e.g. Tuesday"
                  />
                </View>
              </View>

              <View style={[styles.row, width < 360 && styles.rowStacked]}>
                <View style={styles.rowItem}>
                  <FormField
                    label="Start Time"
                    value={formData.start_time || ''}
                    onChangeText={(v) => update('start_time', v)}
                    placeholder="9:00 AM"
                  />
                </View>
                <View style={styles.rowItem}>
                  <FormField
                    label="End Time"
                    value={formData.end_time || ''}
                    onChangeText={(v) => update('end_time', v)}
                    placeholder="11:00 AM"
                  />
                </View>
              </View>

              <FormField
                label="Location"
                value={formData.location || ''}
                onChangeText={(v) => update('location', v)}
                placeholder="Address or venue name"
              />
              <FormField
                label="Price"
                value={formData.price || ''}
                onChangeText={(v) => update('price', v)}
                placeholder="e.g. Free, $5/child"
              />

              <TouchableOpacity
                style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={rs(20)} color="#fff" />
                    <Text style={styles.saveBtnText}>Submit Event</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}

          <View style={{ height: rs(40) }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FormField({
  label, value, onChangeText, placeholder, multiline,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
}) {
  return (
    <View style={fieldStyles.wrapper}>
      <Text style={fieldStyles.label}>{label}</Text>
      <TextInput
        style={[fieldStyles.input, multiline && fieldStyles.multiline]}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        multiline={multiline}
        numberOfLines={multiline ? 3 : 1}
        textAlignVertical={multiline ? 'top' : 'center'}
      />
    </View>
  );
}

const fieldStyles = StyleSheet.create({
  wrapper: { marginBottom: Spacing.md },
  label: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginBottom: rs(4),
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  input: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? rs(12) : rs(10),
    fontSize: FontSize.base,
    color: Colors.text,
    borderWidth: 1,
    borderColor: Colors.border,
    minHeight: rs(46),
  },
  multiline: { minHeight: rs(90), paddingTop: rs(12) },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { flexGrow: 1 },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: Spacing.md,
  },
  headerTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text },

  imageBox: {
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
    marginBottom: Spacing.md,
    ...Shadow.sm,
  },
  imagePlaceholder: {
    flex: 1, alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    borderWidth: 2, borderColor: Colors.border, borderStyle: 'dashed', borderRadius: Radius.lg,
    margin: rs(2),
  },
  imagePlaceholderText: {
    fontSize: FontSize.sm,
    color: Colors.textMuted,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
  imageEditBtn: {
    position: 'absolute', bottom: rs(12), right: rs(12),
    backgroundColor: Colors.primary,
    width: rs(32), height: rs(32), borderRadius: rs(16),
    alignItems: 'center', justifyContent: 'center',
  },

  processingCard: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.md,
    backgroundColor: Colors.primaryLight,
    borderRadius: Radius.md, padding: Spacing.md, marginBottom: Spacing.md,
  },
  processingTitle: { fontSize: FontSize.md, fontWeight: '600', color: Colors.primary },
  processingSubtitle: { fontSize: FontSize.sm, color: Colors.textSecondary },

  manualToggle: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.xs,
    marginBottom: Spacing.md, alignSelf: 'flex-end',
  },
  manualToggleText: { fontSize: FontSize.sm, color: Colors.primary, fontWeight: '500' },

  form: {},
  formTitle: { fontSize: FontSize.xl, fontWeight: '700', color: Colors.text, marginBottom: rs(4) },
  formSubtitle: { fontSize: FontSize.sm, color: Colors.textSecondary, marginBottom: Spacing.lg },

  row: { flexDirection: 'row', gap: Spacing.sm },
  rowStacked: { flexDirection: 'column' },
  rowItem: { flex: 1 },

  saveBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    backgroundColor: Colors.primary, borderRadius: Radius.full,
    paddingVertical: Spacing.md, marginTop: Spacing.md,
    minHeight: rs(52),
    ...Shadow.md,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: FontSize.lg, fontWeight: '700' },
});
