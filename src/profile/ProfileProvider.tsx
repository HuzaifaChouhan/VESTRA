import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/auth/AuthProvider";
import { supabase } from "@/lib/supabase";

export type Profile = {
  name: string;
  email: string;
  username?: string;
  phone?: string;
  dob?: string | null;
  gender?: string;
  location?: string;
  bio?: string;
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
};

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

function mapRowToProfile(row: ProfileRow): Profile {
  return {
    name: row.name ?? "",
    email: row.email ?? "",
    username: row.username ?? "",
    phone: row.phone ?? "",
    dob: row.dob ?? null,
    gender: row.gender ?? "",
    location: row.location ?? "",
    bio: row.bio ?? "",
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
          .select("id, email, name, username, phone, dob, gender, location, bio")
          .eq("id", userId)
          .maybeSingle();

        if (cancelled) return;
        if (error) {
          console.warn("Failed to load profile:", error.message);
          return;
        }
        if (data) {
          setProfileState(mapRowToProfile(data as ProfileRow));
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
    };

    const { data, error } = await supabase
      .from("profiles")
      .upsert(payload, { onConflict: "id" })
      .select("id, email, name, username, phone, dob, gender, location, bio")
      .single();

    if (error) {
      throw new Error(error.message);
    }

    setProfileState(mapRowToProfile(data as ProfileRow));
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
