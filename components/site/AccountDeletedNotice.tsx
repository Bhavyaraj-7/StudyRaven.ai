"use client";

import { useEffect, useState } from "react";

/** After Settings › Delete my account, the landing page says it's done. */
export default function AccountDeletedNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("account") !== "deleted") return;
    setShow(true);
    url.searchParams.delete("account");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);
  if (!show) return null;
  return (
    <p role="status" className="rise-in fixed inset-x-4 top-20 z-40 mx-auto max-w-md rounded-object border border-grayline bg-paper p-4 text-center text-sm font-medium shadow-card">
      Your account and its data have been deleted. Thanks for studying with us.
    </p>
  );
}
