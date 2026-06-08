import { Suspense } from "react";

import { LoginForm } from "./LoginForm";

export default function AdminLoginPage() {
  return (
    <main>
      <section className="auth-panel">
        <p>Admin dashboard</p>
        <h1>Sign in</h1>
        <Suspense>
          <LoginForm />
        </Suspense>
      </section>
    </main>
  );
}
