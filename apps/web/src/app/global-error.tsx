"use client";

/**
 * When the root layout itself fails.
 *
 * error.tsx cannot catch this: it renders inside the layout, and ClerkProvider
 * lives in that layout, so anything that throws while Clerk is mounting takes
 * the boundary down with it and Next falls back to its own unstyled page.
 * Which is to say: the one error this app has a real reason to expect -- an
 * auth provider that cannot reach its service -- was the one with no design.
 *
 * Styles are inline on purpose. This component replaces <html> and <body>
 * wholesale, so the layout that imports globals.css never runs and there is no
 * Tailwind here to use; the values are copied from the custom properties in
 * globals.css (cream, paper, line, ink, ink-soft, clay-deep) so a reader who
 * ends up here is still in the same kitchen.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          padding: "2rem 1.5rem",
          background: "#faf6f0",
          color: "#1f1b17",
          fontFamily: "ui-sans-serif, system-ui, -apple-system, sans-serif",
        }}
      >
        <main
          style={{
            maxWidth: "32rem",
            width: "100%",
            textAlign: "center",
            background: "#fffdfa",
            border: "2px dashed #e5dcd0",
            borderRadius: "1rem",
            padding: "3rem 1.5rem",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "1.75rem", fontWeight: 700, color: "#985631" }}>
            The kitchen is closed
          </h1>
          <p style={{ margin: "0.75rem 0 0", fontSize: "0.875rem", color: "#5d554c" }}>
            Something failed before the page could be drawn. Reloading usually
            sorts it.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: "1.5rem",
              border: "2px solid #985631",
              background: "#985631",
              color: "#fffdfa",
              borderRadius: "9999px",
              padding: "0.75rem 1.25rem",
              fontSize: "0.875rem",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
          {error.digest && (
            <p style={{ margin: "2rem 0 0", fontSize: "0.75rem", color: "#736a60" }}>
              Reference: {error.digest}
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
