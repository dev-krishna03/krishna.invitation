import { createBrowserClient } from "@supabase/ssr";

export function hasValidSupabaseBrowserEnv(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("placeholder.supabase.co"),
  );
}

function getDemoCookieUser() {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)demo_session=([^;]+)/);
  if (!match) return null;
  const email = decodeURIComponent(match[1]);
  return {
    id: email,
    email,
    user_metadata: {
      name: email.split("@")[0],
      role: email.includes("admin")
        ? "SUPER_ADMIN"
        : email.includes("agency")
          ? "COMPANY_ADMIN"
          : "USER",
    },
  };
}

export function createClient(): ReturnType<typeof createBrowserClient> {
  if (!hasValidSupabaseBrowserEnv()) {
    return {
      auth: {
        getUser: async () => ({
          data: { user: getDemoCookieUser() },
          error: null,
        }),
        signOut: async () => {
          if (typeof document !== "undefined") {
            document.cookie = "demo_session=; path=/; max-age=0";
            document.cookie = "krishna_admin=; path=/; max-age=0";
          }
          await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
          return { error: null };
        },
        signInWithPassword: async ({ email }: { email: string }) => {
          return {
            data: { user: { id: email, email } },
            error: { message: "Use Quick Demo Login buttons or configure Supabase env vars." },
          };
        },
        signUp: async () => ({
          data: { user: null },
          error: { message: "Demo preview mode: use Instant Demo Access on the Sign In page." },
        }),
        signInWithOAuth: async () => ({
          data: {},
          error: { message: "Google OAuth requires Supabase configuration." },
        }),
        signInWithOtp: async () => ({
          data: {},
          error: { message: "Magic link emails require Supabase Auth configuration in .env.local." },
        }),
        resetPasswordForEmail: async () => ({
          data: {},
          error: { message: "Password reset emails require Supabase Auth configuration in .env.local." },
        }),
        updateUser: async () => ({
          data: { user: null },
          error: { message: "Updating passwords requires an active Supabase recovery session." },
        }),
      },
      storage: {
        from: () => ({
          upload: async () => ({ data: null, error: { message: "Demo mode" } }),
          getPublicUrl: (p: string) => ({ data: { publicUrl: p } }),
        }),
      },
    };
  }

  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
