"use client";
import { createAuthClient } from "@neon/auth/next";
import { useState } from "react";
import { Aperture } from "lucide-react";

const client = createAuthClient();
export function SignOut() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  return (
    <>
      <button
        className="switch"
        disabled={pending}
        onClick={async () => {
          setPending(true);
          try {
            const result = await client.signOut();
            if (result.error) throw Error();
            location.replace("/auth/sign-in");
          } catch {
            setFailed(true);
            setPending(false);
          }
        }}
      >
        {pending ? "Signing out…" : "Sign out"}
      </button>
      {failed && <span role="alert">Sign-out failed. Try again.</span>}
    </>
  );
}

export function Login() {
  const [register, setRegister] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(data?: FormData) {
    setPending(true);
    setMessage("");
    try {
      if (!data) {
        const response = await client.signIn.social({
          provider: "google",
          callbackURL: location.origin + "/",
        });
        if (response.error) throw Error();
        return;
      }
      const email = String(data.get("email")).trim(),
        password = String(data.get("password"));
      const result = register
        ? await client.signUp.email({ name: String(data.get("name")).trim(), email, password })
        : await client.signIn.email({ email, password });
      if (result.error) {
        setMessage(
          register
            ? "Could not create an account. Check your details or try signing in."
            : "Could not sign in. Check your email and password.",
        );
      } else if ((await client.getSession()).data?.user) {
        location.replace("/");
      } else
        setMessage("No active session. Check your email for verification or try signing in again.");
    } catch {
      setMessage("Could not reach the sign-in service. Please try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <main className="identity">
      <strong>
        <Aperture size={30} /> PactLens
      </strong>
      <form
        className="panel"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(new FormData(e.currentTarget));
        }}
      >
        <h1>{register ? "Create account" : "Sign in"}</h1>
        <p>
          {register
            ? "Start a personal workspace for your contracts."
            : "Open your personal contract workspace."}
        </p>
        <button className="switch" type="button" disabled={pending} onClick={() => submit()}>
          Continue with Google
        </button>
        <div className="divider">or use email</div>
        {register && (
          <label>
            Name
            <input name="name" autoComplete="name" required maxLength={80} pattern=".*[^ ].*" />
          </label>
        )}
        <label>
          Email
          <input type="email" name="email" autoComplete="email" required />
        </label>
        <label>
          Password
          <input
            type="password"
            name="password"
            required
            minLength={8}
            maxLength={128}
            autoComplete={register ? "new-password" : "current-password"}
            placeholder={register ? "At least 8 characters" : undefined}
          />
        </label>
        {message && <p role="alert">{message}</p>}
        <button disabled={pending}>
          {pending ? "Please wait…" : register ? "Create account" : "Sign in"}
        </button>
        <button
          className="alternate"
          type="button"
          disabled={pending}
          onClick={() => {
            setMessage("");
            setRegister(!register);
          }}
        >
          {register ? "Already registered? Sign in" : "New to PactLens? Create account"}
        </button>
      </form>
      <a href="/demo">Explore sample contracts</a>
    </main>
  );
}
