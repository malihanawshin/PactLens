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

function PasswordRecovery({ back }: { back: (success: boolean) => void }) {
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(data: FormData) {
    setPending(true);
    setMessage("");
    try {
      if (!email) {
        const address = String(data.get("email")).trim();
        const result = await client.emailOtp.requestPasswordReset({ email: address });
        if (result.error?.status === 429) {
          setMessage("Too many requests. Wait a few minutes before requesting another code.");
          return;
        }
        if (result.error) throw Error();
        setEmail(address);
      } else {
        const result = await client.emailOtp.resetPassword({
          email,
          otp: String(data.get("code")).trim(),
          password: String(data.get("password")),
        });
        if (result.error) {
          switch (result.error.code) {
            case "OTP_EXPIRED":
            case "TOO_MANY_ATTEMPTS":
              setMessage("That code can no longer be used. Request a new code.");
              return;
            case "INVALID_OTP":
              setMessage("The code didn't match. Enter the most recent reset code.");
              return;
            default:
              throw Error();
          }
        }
        back(true);
      }
    } catch {
      setMessage(
        email
          ? "Could not reset your password. Check the code or request a new one."
          : "Could not request a reset code. Please try again later.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(new FormData(e.currentTarget));
      }}
    >
      <h1>Reset password</h1>
      {email ? (
        <>
          <p>
            If an account exists for {email}, check your inbox and spam folder for a password reset
            code from Neon Auth.
          </p>
          <label>
            Reset code
            <input
              name="code"
              autoComplete="one-time-code"
              inputMode="numeric"
              required
              maxLength={12}
            />
          </label>
          <label>
            New password
            <input
              type="password"
              name="password"
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              placeholder="At least 8 characters"
            />
          </label>
        </>
      ) : (
        <>
          <p>
            Enter the email you used to sign up for PactLens. Neon Auth will send a reset code to
            that inbox.
          </p>
          <label>
            Email
            <input name="email" type="email" autoComplete="email" required />
          </label>
        </>
      )}
      {message && <p role="alert">{message}</p>}
      <button disabled={pending}>
        {pending ? "Please wait…" : email ? "Reset password" : "Send reset code"}
      </button>
      {email && (
        <button
          type="button"
          className="alternate"
          disabled={pending}
          onClick={() => {
            setEmail("");
            setMessage("");
          }}
        >
          Request a new code
        </button>
      )}
      <button type="button" className="alternate" disabled={pending} onClick={() => back(false)}>
        Back to sign in
      </button>
    </form>
  );
}

export function Login() {
  const [recover, setRecover] = useState(false);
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
      {recover ? (
        <PasswordRecovery
          back={(success) => {
            setRecover(false);
            setMessage(success ? "Password updated. Sign in with your new password." : "");
          }}
        />
      ) : (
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
          {!register && (
            <button
              disabled={pending}
              type="button"
              className="alternate"
              onClick={() => setRecover(true)}
            >
              Forgot password?
            </button>
          )}
        </form>
      )}
      <a href="/demo">Explore sample contracts</a>
    </main>
  );
}

export function VerifyReminderEmail({ email }: { email: string }) {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [code, setCode] = useState("");
  async function submit(verify: boolean) {
    setPending(true);
    setMessage("");
    try {
      if (verify) {
        const result = await client.emailOtp.verifyEmail({ email, otp: code.trim() });
        if (result.error) throw Error();
        location.reload();
        return;
      }
      const result = await client.emailOtp.sendVerificationOtp({
        email,
        type: "email-verification",
      });
      if (result.error) throw Error();
      setSent(true);
      setCode("");
      setMessage("Enter the code sent to your account email.");
    } catch {
      setMessage(
        verify
          ? "Could not verify this code. Check it or request a new one."
          : "Could not send a verification code. Please try again later.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <form
      className="verify-email"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(sent);
      }}
    >
      <p>Verify {email} before enabling reminders.</p>
      {sent && (
        <label>
          Verification code
          <input
            required
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={12}
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </label>
      )}
      <button type="submit" disabled={pending}>
        {sent ? "Verify email" : "Send verification code"}
      </button>
      {sent && (
        <button
          type="button"
          className="switch"
          disabled={pending}
          onClick={() => void submit(false)}
        >
          Resend code
        </button>
      )}
      <div role="status">{message}</div>
    </form>
  );
}
