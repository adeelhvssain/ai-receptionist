"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton() {
  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function logout() {
    setIsSubmitting(true);
    await fetch("/api/admin/auth/logout", {
      method: "POST",
    });
    router.replace("/admin/login" as Route);
    router.refresh();
  }

  return (
    <button
      type="button"
      className="secondary"
      onClick={() => void logout()}
      disabled={isSubmitting}
    >
      {isSubmitting ? "Signing out..." : "Sign out"}
    </button>
  );
}
