"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

// Keep the network free for the current page. Warm a route only when
// someone points to it or reaches it with the keyboard.
export default function IntentLink(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [interested, setInterested] = useState(false);
  return (
    <Link
      {...props}
      prefetch={interested ? null : false}
      onMouseEnter={(event) => {
        props.onMouseEnter?.(event);
        setInterested(true);
      }}
      onFocus={(event) => {
        props.onFocus?.(event);
        setInterested(true);
      }}
    />
  );
}
