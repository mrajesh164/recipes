import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { NavHome, NavLinks } from "@/components/NavLinks";
import { Geist, Geist_Mono, Dancing_Script } from "next/font/google";
import {
  ClerkProvider,
  Show,
  SignInButton,
  SignUpButton,
  UserButton,
} from "@clerk/nextjs";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

/**
 * The wordmark face. Display only -- a script at body size is hard to read,
 * and the whole point of the chalky palette is that the interface stays quiet
 * so the photographs can be loud.
 */
const script = Dancing_Script({
  variable: "--font-script",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: "The Perfect Batch",
  description:
    "Say how you want your cookies to come out and this picks one of the real recipes it has, showing the ratios behind the choice.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${script.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        {/* Inside <body>, not around <html>. Current Clerk Next.js SDKs
            require it here. */}
        <ClerkProvider>
          {/* The one band that keeps the texture. The chrome is where the
              character belongs: it is the part of the page with nothing to
              read closely, so a pattern costs nothing there and the app would
              be anonymous without it. */}
          <div className="sprinkled">
            <div className="scallop" aria-hidden />

            {/* flex-wrap, because signed in this header holds four pills and
                the account button, and at 390px they come to 391px inside a
                342px measure. Unwrapped that was 44px of horizontal scroll on
                every signed-in page -- the whole core task -- which is the
                "feels unsturdy" complaint in its worst form: the page itself
                slides sideways under your thumb.

                Wrapping rather than shortening the labels or hiding a
                destination. "Find a recipe" is called what the page does on
                purpose, abbreviating it to "Find" on the one device where
                nobody can hover for a tooltip gives up the clearest thing
                about it, and a header that drops a link on small screens
                hides the app from the reader most likely to be new to it. Two
                rows costs 52px of chrome and keeps all four. */}
            <header className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-4 px-6 py-4">
            {/* Its own boundary. usePathname is a dynamic read, and with
                Cache Components a dynamic read outside a boundary fails the
                prerender of every statically rendered route, which here meant
                /sign-in. The fallback reserves the pill's size so the header
                does not jump when it resolves. */}
            {/* Height only, no lozenge. A pill-shaped placeholder was right
                when every reader got a pill; now that a signed-out reader on
                "/" gets none, a grey pill that appears and then disappears is
                a worse jump than the one it was preventing. h-11 matches the
                pills' own 44px, so the header does not change height either
                way. */}
            <Suspense fallback={<span className="h-11" aria-hidden />}>
              <Show when="signed-in">
                <NavHome />
              </Show>
              <Show when="signed-out">
                <NavHome onlyWhenAway />
              </Show>
            </Suspense>

            {/* Auth state is runtime data, and Cache Components will not
                prerender a route that reads it outside a boundary -- it fails
                the build on /_not-found, not just here. The fallback reserves
                the same height so the header does not jump when it resolves. */}
            {/* Pills, not bare links. On an opaque header these would read as
                navigation on their own; on the sprinkled background they read
                as text floating over a pattern until the cursor finds them. */}
            {/* ml-auto, because the left slot is now empty on the signed-out
                home page and justify-between alone would pull Sign in and
                Sign up over to the left edge. */}
            <nav className="ml-auto flex min-h-[2.5rem] flex-wrap items-center gap-2">
              <Suspense fallback={<span className="h-10" aria-hidden />}>
              <Show when="signed-in">
                {/* Secondary to the task on the home page, deliberately. */}
                <NavLinks />
                <UserButton />
              </Show>

              <Show when="signed-out">
                <SignInButton mode="modal">
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center rounded-full border border-line bg-paper whitespace-nowrap px-3 py-2 text-sm font-semibold text-ink transition-colors hover:border-pink-deep hover:bg-cream-deep sm:px-4"
                  >
                    Sign in
                  </button>
                </SignInButton>
                <SignUpButton mode="modal">
                  <button
                    type="button"
                    className="inline-flex min-h-11 items-center whitespace-nowrap rounded-full border border-clay-deep bg-clay-deep px-3 py-2 text-sm font-semibold text-paper transition hover:brightness-90 sm:px-4"
                  >
                    Sign up
                  </button>
                </SignUpButton>
              </Show>
              </Suspense>
              </nav>
            </header>
          </div>

          {/* The underside of the header band, so every page has it. It used
              to be rendered by each page, which meant / and /find had it and
              /recipes and /saved did not. */}
          <div className="scallop" aria-hidden />

          {children}
        </ClerkProvider>
      </body>
    </html>
  );
}
