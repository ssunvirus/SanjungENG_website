import type { ReactNode } from "react";

// CSS-hidden images may still download. Let the browser select an inline pixel
// on mobile while keeping the desktop image and its responsive loader intact.
export default function DesktopPicture({ children }: { children: ReactNode }) {
  return (
    <picture className="absolute inset-0 block">
      <source
        media="(max-width: 1023px)"
        srcSet="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="
      />
      {children}
    </picture>
  );
}
