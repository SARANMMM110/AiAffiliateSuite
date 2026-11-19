import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import type { WhitelabelMenuLabels } from "@aas/shared";

export type WlBrandDraft = {
  brandName: string;
  companyName: string;
  tagline: string;
  logoUrl: string;
  iconUrl: string;
  primaryColor: string;
  secondaryColor: string;
  websiteUrl: string;
  supportEmail: string;
  loginHeadline: string;
  loginBody: string;
  salesHeadline: string;
  salesBody: string;
  menuLabels: WhitelabelMenuLabels;
};

export type WlTextField =
  | "brandName"
  | "tagline"
  | "salesHeadline"
  | "salesBody"
  | "loginHeadline"
  | "loginBody"
  | "companyName";

type WlEditContextValue = {
  enabled: boolean;
  draft: WlBrandDraft;
  setField: (field: WlTextField, value: string) => void;
  setMenuLabel: (path: string, value: string) => void;
  setLogoUrl: (url: string) => void;
  setIconUrl: (url: string) => void;
  setPrimaryColor: (hex: string) => void;
  setSecondaryColor: (hex: string) => void;
  onUploadLogo?: () => void;
};

const WlEditContext = createContext<WlEditContextValue | null>(null);

export function WlEditProvider({
  enabled,
  draft,
  onChange,
  onUploadLogo,
  children,
}: {
  enabled: boolean;
  draft: WlBrandDraft;
  onChange: (next: WlBrandDraft) => void;
  onUploadLogo?: () => void;
  children: ReactNode;
}) {
  const setField = useCallback(
    (field: WlTextField, value: string) => {
      onChange({ ...draft, [field]: value });
    },
    [draft, onChange],
  );

  const setMenuLabel = useCallback(
    (path: string, value: string) => {
      onChange({
        ...draft,
        menuLabels: { ...draft.menuLabels, [path]: value },
      });
    },
    [draft, onChange],
  );

  const value = useMemo<WlEditContextValue>(
    () => ({
      enabled,
      draft,
      setField,
      setMenuLabel,
      setLogoUrl: (url) => onChange({ ...draft, logoUrl: url }),
      setIconUrl: (url) => onChange({ ...draft, iconUrl: url }),
      setPrimaryColor: (hex) => onChange({ ...draft, primaryColor: hex }),
      setSecondaryColor: (hex) => onChange({ ...draft, secondaryColor: hex }),
      onUploadLogo,
    }),
    [enabled, draft, setField, setMenuLabel, onChange, onUploadLogo],
  );

  return (
    <WlEditContext.Provider value={value}>{children}</WlEditContext.Provider>
  );
}

export function useWlEdit() {
  return useContext(WlEditContext);
}
