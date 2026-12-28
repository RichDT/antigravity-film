"use client";

import Link from "@/components/site-link";
import { usePathname, useRouter } from "next/navigation";
import { Search, Award, Calendar, LockOpen, LogOut, MessageSquare, LogIn, UserRound, Info, HelpCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useAuthStatus } from "@/lib/use-auth-status";
import { cn } from "@/lib/utils";
import { HexMark } from "@/components/admit-one/ticket";

const navItems = [
  { href: "/about", label: "About", icon: Info },
  { href: "/years", label: "Years", icon: Calendar },
  { href: "/categories", label: "Categories", icon: Award },
  { href: "/search", label: "Search", icon: Search },
  { href: "/faq", label: "FAQ", icon: HelpCircle },
  { href: "/feedback", label: "Feedback", icon: MessageSquare },
];

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { signedIn, isAdmin, handle } = useAuthStatus();

  async function handleSignOut() {
    await createClient().auth.signOut();
    router.refresh();
  }

  // Nav links: small capitals in Wix Madefor Text, underlined when current.
  // Below 1024px they stay icons only (Rich's header rule), labelled for screen readers.
  const linkCls = (active: boolean) => cn(
    "touch-target inline-flex items-center gap-2 border-b pb-1 font-reading text-[12.5px] font-semibold uppercase tracking-[0.1em] transition-colors whitespace-nowrap",
    "max-lg:h-10 max-lg:w-9 max-lg:justify-center max-lg:border-b-2 max-lg:pb-0",
    active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
  );

  return (
    <header className="sticky top-0 z-50 w-full border-b border-dashed border-foreground/25 bg-background/90 backdrop-blur-xl">
      <div className="mx-auto flex h-16 lg:h-20 w-full max-w-6xl items-center justify-between gap-3 px-4 md:px-8 max-sm:px-3">
        {/* Logo: the gold hexagon RP mark, the name in display caps, and the ticket line */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 transition-opacity hover:opacity-85">
          <HexMark className="h-9 w-auto lg:h-11" />
          <span className="flex flex-col leading-none max-[399px]:sr-only">
            <span className="font-display text-2xl font-black uppercase lg:text-3xl max-sm:text-xl whitespace-nowrap">Rich Picks</span>
            <span className="hidden text-[10px] uppercase tracking-ticket text-muted-foreground sm:block">Admit one · since 2005</span>
          </span>
        </Link>

        <div className="flex items-center gap-1 lg:gap-6">
          <nav aria-label="Primary" className="flex items-center gap-1 lg:gap-5 max-sm:gap-0">
            {navItems.map(({ href, label, icon: Icon }) => {
              const isActive = pathname.startsWith(href) || (href === "/years" && pathname.startsWith("/year/"));
              return (
                <Link key={href} href={href} title={label} aria-label={label} aria-current={isActive ? "page" : undefined} className={linkCls(isActive)}>
                  <Icon className="h-4 w-4 lg:hidden" />
                  <span className="hidden lg:inline">{label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Account: "Sign in" for visitors; @handle (+ Admin for the admin) when signed in */}
          <div className="ml-1 pl-2 max-sm:pl-1 border-l border-dashed border-foreground/25 flex items-center gap-1 lg:gap-4 max-sm:gap-0">
            {isAdmin && (
              <Link href="/admin/add-review" title="Admin tools" aria-label="Admin tools" className={cn(linkCls(pathname.startsWith('/admin')), "text-primary hover:text-primary")}>
                <LockOpen className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Admin</span>
              </Link>
            )}
            {signedIn ? (
              <Link href="/account" title="Your account" aria-label="Your account" className={linkCls(pathname === '/account')}>
                <UserRound className="h-3.5 w-3.5" />
                <span className="hidden lg:inline max-w-[10rem] truncate normal-case tracking-normal">{handle ? `@${handle}` : 'Account'}</span>
              </Link>
            ) : (
              <Link href={`/signin?next=${encodeURIComponent(pathname)}`} title="Sign in" aria-label="Sign in" className={linkCls(pathname === '/signin')}>
                <LogIn className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Sign in</span>
              </Link>
            )}
            {signedIn && (
              <button type="button" onClick={handleSignOut} title="Log out" aria-label="Log out"
                className="hidden sm:inline-flex items-center gap-1.5 font-reading text-[12.5px] font-semibold uppercase tracking-[0.1em] text-muted-foreground hover:text-foreground">
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Log out</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

/** Footer: the house line and the small pages, on a dashed rule. */
export function SiteFooter() {
  return (
    <footer className="mx-auto mt-24 w-full max-w-6xl px-5 pb-10 md:px-8">
      <div className="flex flex-col gap-4 border-t border-dashed border-foreground/25 pt-6 text-xs leading-relaxed text-muted-foreground md:flex-row md:items-start md:justify-between">
        <p>Rich Picks for Film Excellence · grades on an A+ to F- scale · since 2005.</p>
        <nav aria-label="Site information" className="flex flex-wrap gap-x-5 gap-y-2 uppercase tracking-[0.18em]">
          {[["/about", "About"], ["/faq", "FAQ"], ["/feedback", "Feedback"], ["/privacy", "Privacy"], ["/terms", "Terms"]].map(([href, label]) => (
            <Link key={href} href={href} className="touch-target hover:text-foreground">{label}</Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
