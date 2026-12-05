import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { categoryForPath, limits, rateLimit } from "@/lib/rate-limit";

function hasValidSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(
    url &&
      key &&
      url.startsWith("http") &&
      !url.includes("placeholder.supabase.co"),
  );
}

export async function updateSession(request: NextRequest) {
  const { pathname: path } = request.nextUrl;
  if (path.startsWith("/api/")) {
    const cat = categoryForPath(path);
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
    const result = rateLimit(`${cat}:${ip}:${path}`, limits[cat]);
    if (!result.allowed) {
      return new NextResponse(JSON.stringify({ error: "Rate limit exceeded" }), {
        status: 429,
        headers: {
          "content-type": "application/json",
          "x-ratelimit-remaining": String(result.remaining),
          "x-ratelimit-reset": String(result.resetAt),
        },
      });
    }
  }

  let response = NextResponse.next({ request });

  const rawDemo = request.cookies.get("demo_session")?.value;
  const demoSession = rawDemo ? decodeURIComponent(rawDemo) : undefined;
  let user: {
    id: string;
    email?: string;
    app_metadata?: Record<string, unknown>;
    user_metadata?: Record<string, unknown>;
  } | null = null;

  const allowDemoCookie =
    !hasValidSupabaseEnv() || process.env.NEXT_PUBLIC_DEMO_MODE === "true";

  if (demoSession && allowDemoCookie) {
    const role = demoSession.includes("admin")
      ? "SUPER_ADMIN"
      : demoSession.includes("agency")
        ? "COMPANY_ADMIN"
        : "USER";
    user = {
      id: demoSession,
      email: demoSession,
      app_metadata: { role },
      user_metadata: { role },
    };
  } else if (hasValidSupabaseEnv()) {
    try {
      const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          cookies: {
            getAll() {
              return request.cookies.getAll();
            },
            setAll(cookiesToSet) {
              cookiesToSet.forEach(({ name, value }) =>
                request.cookies.set(name, value),
              );
              response = NextResponse.next({ request });
              cookiesToSet.forEach(({ name, value, options }) =>
                response.cookies.set(name, value, options),
              );
            },
          },
        },
      );
      const {
        data: { user: supabaseUser },
      } = await supabase.auth.getUser();
      user = supabaseUser;
    } catch {
      user = null;
    }
  }

  const { pathname } = request.nextUrl;
  const isAdmin = pathname.startsWith("/krishna/admin");
  const isProtected =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/company") ||
    isAdmin;

  const hasAdminCode = Boolean(request.cookies.get("krishna_admin")?.value);

  if (!user && isProtected && !(isAdmin && hasAdminCode)) {
    const url = request.nextUrl.clone();
    url.pathname = isAdmin ? "/krishna" : "/login";
    if (!isAdmin) url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (user && isAdmin && !hasAdminCode && allowDemoCookie) {
    const role = (user.app_metadata?.role ?? user.user_metadata?.role) as
      | string
      | undefined;
    if (role !== "SUPER_ADMIN") {
      const url = request.nextUrl.clone();
      url.pathname = "/krishna";
      return NextResponse.redirect(url);
    }
  }

  return response;
}
