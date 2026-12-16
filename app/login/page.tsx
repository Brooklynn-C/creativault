"use client";

import { useActionState, useState } from "react";
import { signIn, signUp, type FormState } from "../actions";

export default function Login() {
  const [mode, setMode] = useState<"in" | "up">("in");
  const [inState, inAction, inPending] = useActionState(signIn, {} as FormState);
  const [upState, upAction, upPending] = useActionState(signUp, {} as FormState);
  const state = mode === "in" ? inState : upState;
  return (
    <div className="auth">
      <h1>{mode === "in" ? "Sign in" : "Create account"}</h1>
      <form className="panel stack" action={mode === "in" ? inAction : upAction}>
        <label>Email<input type="email" name="email" required autoComplete="email" /></label>
        <label>Password (8+ characters)<input type="password" name="password" minLength={8} required autoComplete={mode === "in" ? "current-password" : "new-password"} /></label>
        {state.error && <p className="error" role="alert">{state.error}</p>}
        <button className="primary" disabled={inPending || upPending}>{mode === "in" ? "Sign in" : "Create account"}</button>
      </form>
      <p>
        {mode === "in" ? "New here? " : "Already have an account? "}
        <button className="link" onClick={() => setMode(mode === "in" ? "up" : "in")}>{mode === "in" ? "Create an account" : "Sign in"}</button>
      </p>
    </div>
  );
}
