import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { DEMO_USERS } from "@/lib/demo-data";

function hasValidSupabaseServerEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("placeholder.supabase.co"),
  );
}

function buildSupabaseStyleUser(dbUser: {
  id: string;
  email: string;
  name: string | null;
  role: string;
  created_at: Date;
  updated_at: Date;
}): User {
  return {
    id: dbUser.id,
    app_metadata: { role: dbUser.role },
    user_metadata: {
      role: dbUser.role,
      full_name: dbUser.name,
      name: dbUser.name,
    },
    aud: "authenticated",
    confirmation_sent_at: "",
    recovery_sent_at: "",
    email_change_sent_at: "",
    new_email: "",
    invited_at: "",
    action_link: "",
    email: dbUser.email,
    phone: "",
    created_at: dbUser.created_at.toISOString(),
    confirmed_at: dbUser.created_at.toISOString(),
    email_confirmed_at: dbUser.created_at.toISOString(),
    phone_confirmed_at: "",
    last_sign_in_at: new Date().toISOString(),
    role: "authenticated",
    updated_at: dbUser.updated_at.toISOString(),
    identities: [],
    is_anonymous: false,
  };
}

export async function createClient(): Promise<SupabaseClient> {
  const cookieStore = await cookies();
  const rawDemo = cookieStore.get("demo_session")?.value;
  const demoEmail = rawDemo ? decodeURIComponent(rawDemo) : undefined;

  const client: SupabaseClient = (hasValidSupabaseServerEnv()
    ? createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll() {
              return cookieStore.getAll();
            },
            setAll(cookiesToSet) {
              try {
                cookiesToSet.forEach(({ name, value, options }) =>
                  cookieStore.set(name, value, options),
                );
              } catch {
                // Called from a Server Component; middleware will refresh the session.
              }
            },
          },
        },
      )
    : {
        auth: {
          getUser: async () => ({ data: { user: null }, error: null }),
          signOut: async () => ({ error: null }),
          signInWithPassword: async () => ({
            data: { user: null },
            error: { message: "Use Instant Demo Access credentials." },
          }),
          exchangeCodeForSession: async () => ({ error: null }),
        },
      }) as unknown as SupabaseClient;

  if (demoEmail && (!hasValidSupabaseServerEnv() || process.env.NEXT_PUBLIC_DEMO_MODE === "true")) {
    const authObj = client.auth as {
      getUser: (jwt?: string) => Promise<{ data: { user: User | null }; error: null }>;
    };
    authObj.getUser = async () => {
      try {
        const isUuid =
          /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
            demoEmail,
          );
        const dbUser = await prisma.user.findFirst({
          where: isUuid
            ? { OR: [{ id: demoEmail }, { email: demoEmail }] }
            : { email: demoEmail },
        });
        if (dbUser) {
          return {
            data: { user: buildSupabaseStyleUser(dbUser) },
            error: null,
          };
        }
        // Fallback to matching DEMO_USERS entry if DB row didn't match
        const fallbackUser =
          DEMO_USERS.find((u) => u.email === demoEmail) || DEMO_USERS[0];
        return {
          data: { user: buildSupabaseStyleUser(fallbackUser) },
          error: null,
        };
      } catch (err) {
        console.error("Error retrieving demo user in createClient:", err);
        const fallbackUser =
          DEMO_USERS.find((u) => u.email === demoEmail) || DEMO_USERS[0];
        return {
          data: { user: buildSupabaseStyleUser(fallbackUser) },
          error: null,
        };
      }
    };
  }

  return client;
}
