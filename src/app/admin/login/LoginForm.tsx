"use client";

import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import type { FormEvent } from "react";
import { useState } from "react";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setErrorMessage(null);

    const formData = new FormData(event.currentTarget);
    const response = await fetch("/api/admin/auth/login", {
      body: JSON.stringify({
        username: formData.get("username"),
        password: formData.get("password"),
      }),
      headers: {
        "Content-Type": "application/json",
      },
      method: "POST",
    });

    setIsSubmitting(false);

    if (!response.ok) {
      setErrorMessage(mapErrorStatus(response.status));
      return;
    }

    router.replace(getSafeNextPath(searchParams.get("next")));
    router.refresh();
  }

  return (
    <form className="auth-form" onSubmit={(event) => void submitLogin(event)}>
      <label htmlFor="username">
        Username
        <input id="username" name="username" autoComplete="username" required />
      </label>
      <label htmlFor="password">
        Password
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Signing in..." : "Sign in"}
      </button>
      {errorMessage ? <p className="error">{errorMessage}</p> : null}
    </form>
  );
}

function mapErrorStatus(status: number): string {
  if (status === 503) {
    return "Admin auth is not configured. Check ADMIN_USERNAME, ADMIN_PASSWORD, and ADMIN_AUTH_SECRET.";
  }

  return "Invalid username or password.";
}

function getSafeNextPath(nextPath: string | null): Route {
  if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
    return "/admin/bookings" as Route;
  }

  return nextPath as Route;
}
