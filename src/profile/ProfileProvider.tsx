import { createContext, useContext, type ReactNode } from "react";

import { usePersistedState } from "@/storage/usePersistedState";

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

const DEFAULT_PROFILE: Profile = {
  name: "Your name",
  email: "you@example.com",
};

type ProfileContextValue = {
  profile: Profile;
  setProfile: (profile: Profile) => void;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile, loaded] = usePersistedState<Profile>(
    "vestra.profile",
    DEFAULT_PROFILE
  );

  if (!loaded) return null;

  return (
    <ProfileContext.Provider value={{ profile, setProfile }}>
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error("useProfile must be used inside ProfileProvider");
  return value;
}