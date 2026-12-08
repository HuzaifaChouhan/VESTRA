import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/lib/supabase";
import {
  deleteItemPhoto,
  getSignedItemPhotoUrl,
  uploadProfileAvatar,
} from "@/storage/itemPhotos";

export type Profile = {
  name: string;
  email: string;
  username?: string;
  phone?: string;
  dob?: string | null;
  gender?: string;
  location?: string;
  bio?: string;
  avatarPath?: string | null;
  avatarUri?: string;
};

const EMPTY_PROFILE: Profile = {
  name: "",
  email: "",
};

type ProfileRow = {
  id: string;
  email: string | null;
  name: string | null;
  username: string | null;
  phone: string | null;
  dob: string | null;
  gender: string | null;
  location: string | null;
  bio: string | null;
  avatar_path: string | null;
};

const PROFILE_COLUMNS =
  "id, email, name, username, phone, dob, gender, location, bio, avatar_path";

type ProfileContextValue = {
  profile: Profile;
  isLoading: boolean;
  setProfile: (profile: Profile) => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

function fallbackProfileFromUser(user: NonNullable<ReturnType<typeof useAuth>["user"]>): Profile {
  const metaName =
    typeof user.user_metadata?.name === "string" ? user.user_metadata.name : "";
  const email = user.email ?? "";
  return {
    name: metaName || email.split("@")[0] || "Your name",
    email,
  };
}

function mapRowToProfile(row: ProfileRow, avatarUri?: string): Profile {
  return {
    name: row.name ?? "",
    email: row.email ?? "",
    username: row.username ?? "",
    phone: row.phone ?? "",
    dob: row.dob ?? null,
    gender: row.gender ?? "",
    location: row.location ?? "",
    bio: row.bio ?? "",
    avatarPath: row.avatar_path ?? null,
    avatarUri,
  };
}

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [profile, setProfileState] = useState<Profile>(EMPTY_PROFILE);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;

    if (!user || !userId) {
      setProfileState(EMPTY_PROFILE);
      setIsLoading(false);
      return;
    }

    const fallback = fallbackProfileFromUser(user);
    setProfileState(fallback);
    setIsLoading(true);

    (async () => {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select(PROFILE_COLUMNS)
          .eq("id", userId)
          .maybeSingle();

        if (cancelled) return;
        if (error) {
          console.warn("Failed to load profile:", error.message);
          return;
        }
        if (data) {
          const row = data as ProfileRow;
          const signedAvatarUri = row.avatar_path
            ? await getSignedItemPhotoUrl(row.avatar_path)
            : undefined;
          if (!cancelled) {
            setProfileState(mapRowToProfile(row, signedAvatarUri));
          }
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, userId]);

  async function setProfile(next: Profile) {
    if (!userId) {
      throw new Error("You must be signed in to update your profile.");
    }

    let nextAvatarPath: string | null = profile.avatarPath ?? null;
    let nextAvatarUri: string | undefined = profile.avatarUri;
    let uploadedPath: string | null = null;
    let pathToDeleteAfterSave: string | null = null;

    if (next.avatarUri !== profile.avatarUri) {
      if (next.avatarUri) {
        uploadedPath = await uploadProfileAvatar(userId, next.avatarUri);
        nextAvatarPath = uploadedPath;
        nextAvatarUri =
          (await getSignedItemPhotoUrl(uploadedPath)) ?? next.avatarUri;
        if (profile.avatarPath && profile.avatarPath !== uploadedPath) {
          pathToDeleteAfterSave = profile.avatarPath;
        }
      } else {
        if (profile.avatarPath) {
          pathToDeleteAfterSave = profile.avatarPath;
        }
        nextAvatarPath = null;
        nextAvatarUri = undefined;
      }
    }

    const payload = {
      id: userId,
      name: next.name,
      email: next.email,
      username: next.username ?? "",
      phone: next.phone ?? "",
      dob: next.dob ?? null,
      gender: next.gender ?? "",
      location: next.location ?? "",
      bio: next.bio ?? "",
      avatar_path: nextAvatarPath,
    };

    const { data, error } = await supabase
      .from("profiles")
      .upsert(payload, { onConflict: "id" })
      .select(PROFILE_COLUMNS)
      .single();

    if (error) {
      if (uploadedPath) {
        await deleteItemPhoto(uploadedPath);
      }
      throw new Error(error.message);
    }

    if (pathToDeleteAfterSave) {
      await deleteItemPhoto(pathToDeleteAfterSave);
    }

    setProfileState(mapRowToProfile(data as ProfileRow, nextAvatarUri));
  }

  return (
    <ProfileContext.Provider value={{ profile, isLoading, setProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error("useProfile must be used inside ProfileProvider");
  return value;
}
