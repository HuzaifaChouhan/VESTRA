
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { useRef, useState, type ComponentRef } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { FadeInUp } from "@/components/FadeInUp";
import { RADIUS } from "@/constants/radius";
import { useProfile } from "@/profile/ProfileProvider";
import { useTheme } from "@/theme/ThemeProvider";
import {
  AVATAR_SIZE,
  useAvatarTransition,
} from "@/transitions/AvatarTransition";

const AVATAR_PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.85,
};

function parseDob(value?: string | null): Date | null {
  if (!value) return null;
  const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (dateOnly) {
    const year = Number(dateOnly[1]);
    const month = Number(dateOnly[2]) - 1;
    const day = Number(dateOnly[3]);
    return new Date(year, month, day);
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatDobForDb(date: Date | null): string | null {
  if (!date) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export default function EditProfileScreen() {
  const { colors } = useTheme();
  const { profile, setProfile } = useProfile();
  const { fly } = useAvatarTransition();

  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [avatarUri, setAvatarUri] = useState<string | undefined>(profile.avatarUri);

  const [username, setUsername] = useState(profile.username ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [dob, setDob] = useState<Date | null>(() => parseDob(profile.dob));
  const [gender, setGender] = useState(profile.gender ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");
  const [location, setLocation] = useState(profile.location ?? "");

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [error, setError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [landed, setLanded] = useState(false);

  const anchorRef = useRef<ComponentRef<typeof View>>(null);
  const hasStarted = useRef(false);

  const initial = (name.trim()[0] ?? "?").toUpperCase();

  function startFlight() {
    if (hasStarted.current) return;
    hasStarted.current = true;

    setTimeout(() => {
      const anchor = anchorRef.current;

      if (!anchor) {
        setLanded(true);
        return;
      }

      anchor.measureInWindow((x, y) => {
        fly({
          to: { x, y },
          letter: initial,
          imageUri: avatarUri,
          onLanded: () => setLanded(true),
        });
      });
    }, 60);
  }

  async function pickAvatarFromGallery() {
    const result = await ImagePicker.launchImageLibraryAsync(AVATAR_PICKER_OPTIONS);
    if (!result.canceled && result.assets?.[0]?.uri) {
      setAvatarUri(result.assets[0].uri);
    }
  }

  async function takeAvatarPhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Camera permission needed", "Allow camera access to take a photo.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync(AVATAR_PICKER_OPTIONS);
    if (!result.canceled && result.assets?.[0]?.uri) {
      setAvatarUri(result.assets[0].uri);
    }
  }

  async function handleSave() {
    if (isSaving) return;

    if (!name.trim()) {
      setError("Enter your name.");
      return;
    }

    if (phone && !/^\+?[0-9\s-]{7,15}$/.test(phone)) {
      setError("Enter a valid phone number.");
      return;
    }

    setError("");
    setIsSaving(true);

    try {
      await setProfile({
        ...profile,
        name: name.trim(),
        email: email.trim(),
        username: username.trim(),
        phone: phone.trim(),
        dob: formatDobForDb(dob),
        gender,
        location: location.trim(),
        bio: bio.trim(),
        avatarUri,
      });

      router.back();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setIsSaving(false);
    }
  }

  const inputStyle = [
    styles.input,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      color: colors.text,
    },
  ];

  function SectionTitle({ children }: { children: string }) {
    return (
      <Text style={[styles.sectionTitle, { color: colors.text }]}>
        {children}
      </Text>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.avatarWrap}>
        <Pressable
          onPress={() => void pickAvatarFromGallery()}
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          ref={anchorRef}
          collapsable={false}
          onLayout={startFlight}
          style={[
            styles.avatar,
            {
              backgroundColor: colors.primary,
              opacity: landed ? 1 : 0,
            },
          ]}
        >
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={styles.avatarImage} />
          ) : (
            <Text style={[styles.avatarText, { color: colors.onPrimary }]}>
              {initial}
            </Text>
          )}
        </Pressable>

        <View style={styles.avatarActions}>
          <Pressable
            onPress={() => void pickAvatarFromGallery()}
            style={[
              styles.avatarActionBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="images-outline" size={14} color={colors.text} />
            <Text style={[styles.avatarActionText, { color: colors.text }]}>
              Gallery
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void takeAvatarPhoto()}
            style={[
              styles.avatarActionBtn,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Ionicons name="camera-outline" size={14} color={colors.text} />
            <Text style={[styles.avatarActionText, { color: colors.text }]}>
              Camera
            </Text>
          </Pressable>
          {avatarUri ? (
            <Pressable
              onPress={() => setAvatarUri(undefined)}
              style={[
                styles.avatarActionBtn,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <Ionicons name="trash-outline" size={14} color={colors.danger} />
              <Text style={[styles.avatarActionText, { color: colors.danger }]}>
                Remove
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <FadeInUp
        delay={150}
        duration={400}
        turnY={-100}
        style={styles.form}
      >
        <SectionTitle>Personal Information</SectionTitle>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            Full Name *
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Your full name"
            placeholderTextColor={colors.textMuted}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            Username
          </Text>
          <TextInput
            value={username}
            onChangeText={setUsername}
            placeholder="@username"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            Email Address
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor={colors.textMuted}
            keyboardType="email-address"
            autoCapitalize="none"
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            Phone Number
          </Text>
          <TextInput
            value={phone}
            onChangeText={setPhone}
            placeholder="+91 98765 43210"
            placeholderTextColor={colors.textMuted}
            keyboardType="phone-pad"
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            Date of Birth
          </Text>

          <Pressable
            onPress={() => setShowDatePicker(true)}
            style={inputStyle}
          >
            <Text style={{ color: dob ? colors.text : colors.textMuted }}>
              {dob ? dob.toLocaleDateString("en-IN") : "Select your date of birth"}
            </Text>
          </Pressable>

          {showDatePicker && (
            <DateTimePicker
              value={dob ?? new Date(2000, 0, 1)}
              mode="date"
              maximumDate={new Date()}
              display={Platform.OS === "ios" ? "spinner" : "default"}
              onValueChange={(event, selectedDate) => {
                setDob(selectedDate);
                setShowDatePicker(false);
              }}
              onDismiss={() => setShowDatePicker(false)}
            />
          )}
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            Gender (Optional)
          </Text>

          <View style={styles.genderRow}>
            {["Male", "Female", "Other", "Prefer not to say"].map((item) => (
              <Pressable
                key={item}
                onPress={() => setGender(item)}
                style={[
                  styles.genderOption,
                  {
                    borderColor:
                      gender === item ? colors.primary : colors.border,
                    backgroundColor:
                      gender === item ? colors.primary : colors.surface,
                  },
                ]}
              >
                <Text
                  style={{
                    color: gender === item ? colors.onPrimary : colors.text,
                  }}
                >
                  {item}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            Location
          </Text>
          <TextInput
            value={location}
            onChangeText={setLocation}
            placeholder="City, Country"
            placeholderTextColor={colors.textMuted}
            style={inputStyle}
          />
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.textMuted }]}>
            Bio
          </Text>
          <TextInput
            value={bio}
            onChangeText={setBio}
            placeholder="Tell us a little about yourself..."
            placeholderTextColor={colors.textMuted}
            multiline
            numberOfLines={4}
            style={[inputStyle, styles.bioInput]}
          />
        </View>

        {error !== "" && (
          <Text style={{ color: colors.danger }}>{error}</Text>
        )}

        <Pressable
          onPress={handleSave}
          disabled={isSaving}
          style={[styles.button, { backgroundColor: colors.primary }]}
        >
          {isSaving ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={[styles.buttonText, { color: colors.onPrimary }]}>
              Save Changes
            </Text>
          )}
        </Pressable>
      </FadeInUp>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 24,
    paddingBottom: 40,
  },
  avatarWrap: {
    alignItems: "center",
    paddingVertical: 8,
    gap: 12,
  },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: RADIUS.pill,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  avatarImage: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: "600",
  },
  avatarActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  avatarActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  avatarActionText: {
    fontSize: 13,
    fontWeight: "600",
  },
  form: {
    gap: 18,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "600",
    marginTop: 4,
  },
  field: {
    gap: 8,
  },
  label: {
    fontSize: 13,
  },
  input: {
    borderWidth: 1,
    borderRadius: RADIUS.sharp,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
  },
  bioInput: {
    minHeight: 100,
    textAlignVertical: "top",
  },
  genderRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  genderOption: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  button: {
    alignItems: "center",
    justifyContent: "center",
    minHeight: 52,
    borderRadius: RADIUS.pill,
    marginTop: 8,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "600",
  },
});
