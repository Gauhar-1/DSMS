import { createServerClient } from '@supabase/ssr';
import { type NextRequest, NextResponse } from 'next/server';

// Routes that don't require authentication
const PUBLIC_ROUTES = ['/login', '/auth/callback'];

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Skip middleware for static files and API routes
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.includes('.') // static files
  ) {
    return NextResponse.next();
  }

  // Anti-CSRF: Check origin for Server Actions (POST requests)
  if (request.method === 'POST') {
    const origin = request.headers.get('origin');
    const host = request.headers.get('host');
    if (origin && host && !origin.includes(host)) {
      return new NextResponse('Forbidden', { status: 403 });
    }
  }

  let supabaseResponse = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // Explicitly update request.cookies so that subsequent operations in middleware see the updated cookies
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          
          // Apply cookies to the response object to send to the client
          supabaseResponse = NextResponse.next({
            request: {
              headers: request.headers,
            },
          });
          
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Use getUser() to ensure the token is valid, not just a stale local session
  const { data, error } = await supabase.auth.getUser();

  // If there's an error getting the user and it's not a public route, 
  // they likely have an invalid refresh token or totally expired session.
  if (error && !PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', pathname);
    url.searchParams.set('reason', 'expired');
    // Important: we still return a response that carries the cleared cookies
    const redirectResponse = NextResponse.redirect(url);
    // Copy cookies from supabaseResponse (which has cleared the auth cookies) to redirectResponse
    supabaseResponse.cookies.getAll().forEach(cookie => {
      redirectResponse.cookies.set(cookie.name, cookie.value);
    });
    return redirectResponse;
  }

  const user = data.user;

  const role = user?.app_metadata?.role;
  const isActive = user?.app_metadata?.is_active;


  if (user && !isActive) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('reason', 'account_disabled');
    const redirectResponse = NextResponse.redirect(url);
    request.cookies.getAll().forEach(cookie => {
       if (cookie.name.includes('-auth-token')) {
           redirectResponse.cookies.delete(cookie.name);
       }
    });
    return redirectResponse;
  }

  // Allow public routes
  if (PUBLIC_ROUTES.some((route) => pathname.startsWith(route))) {
    // If user is already authenticated, redirect to appropriate dashboard
    if (user) {
      if (role === 'admin' || role === 'manager') {
        const redirectResponse = NextResponse.redirect(new URL('/admin/inventory', request.url));
        supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
        return redirectResponse;
      }
      if (role === 'picker') {
        const redirectResponse = NextResponse.redirect(new URL('/picker', request.url));
        supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
        return redirectResponse;
      }
      // If no role is found, they are authenticated but not set up.
      // Redirect back to login with a specific error or let them stay on public routes?
      // Let's redirect to login with a specific reason.
      if (pathname !== '/login') {
         const redirectResponse = NextResponse.redirect(new URL('/login?reason=setup_pending', request.url));
         supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
         return redirectResponse;
      }
    }
    return supabaseResponse;
  }

  // Redirect unauthenticated users to login
  if (!user) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('redirect', pathname);
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
    return redirectResponse;
  }

  if (!role) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.searchParams.set('reason', 'setup_pending');
    const redirectResponse = NextResponse.redirect(url);
    supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
    return redirectResponse;
  }

  // RBAC: Admin routes
  if (pathname.startsWith('/admin')) {
    if (role !== 'admin' && role !== 'manager') {
      // Non-admin trying to access admin routes
      if (role === 'picker') {
        const redirectResponse = NextResponse.redirect(new URL('/picker', request.url));
        supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
        return redirectResponse;
      }
      const redirectResponse = NextResponse.redirect(new URL('/login', request.url));
      supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
      return redirectResponse;
    } else if (role === 'manager') {
      if (pathname.startsWith('/admin/team') || pathname === '/admin') {
        const redirectResponse = NextResponse.redirect(new URL('/admin/inventory', request.url));
        supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
        return redirectResponse;
      }
    }
  }

  // RBAC: Picker routes (accessible by picker + admin)
  if (pathname.startsWith('/picker')) {
    if (role !== 'picker' && role !== 'admin' && role !== 'manager') {
      const redirectResponse = NextResponse.redirect(new URL('/login', request.url));
      supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
      return redirectResponse;
    }
  }

  // Root redirect based on role
  if (pathname === '/') {
    if (role === 'admin' || role === 'manager') {
      const redirectResponse = NextResponse.redirect(new URL('/admin/inventory', request.url));
      supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
      return redirectResponse;
    }
    if (role === 'picker') {
      const redirectResponse = NextResponse.redirect(new URL('/picker', request.url));
      supabaseResponse.cookies.getAll().forEach(cookie => redirectResponse.cookies.set(cookie.name, cookie.value));
      return redirectResponse;
    }
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
