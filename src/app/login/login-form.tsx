"use client";

import { Eye, EyeOff } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  InlineFieldError,
  InlineFormError,
} from "@/components/admin/InlineFieldError";
import { Input } from "@/components/ui/input";
import { clearFieldError, presentFormError } from "@/lib/form-error";

const LOGIN_FIELDS = ["email", "password"] as const;
const INVALID_LOGIN = "Invalid email or password.";

function failureFromSignIn(code: string | undefined) {
  if (!code || code === "credentials") {
    return presentFormError(INVALID_LOGIN, {}, LOGIN_FIELDS);
  }

  try {
    const parsed = JSON.parse(code) as {
      message?: string;
      fields?: Record<string, string>;
    };

    return presentFormError(parsed.message, parsed.fields, LOGIN_FIELDS);
  } catch {
    return presentFormError(INVALID_LOGIN, {}, LOGIN_FIELDS);
  }
}

export default function LoginForm() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError(null);
    setFieldErrors({});
    setIsLoading(true);

    try {
      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (!result || result.error) {
        const presented = failureFromSignIn(result?.code);
        setError(presented.formError);
        setFieldErrors(presented.fieldErrors);
        return;
      }

      setError(null);
      setFieldErrors({});
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
      setFieldErrors({});
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Email */}
      <div>
        <label
          htmlFor="email"
          className="font-mono-label text-xs uppercase tracking-wider text-ink-soft"
        >
          Email
        </label>

        <Input
          id="email"
          name="email"
          type="email"
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
            setFieldErrors((previous) => clearFieldError(previous, "email"));
          }}
          placeholder="you@example.com"
          autoComplete="email"
          required
          disabled={isLoading}
          aria-invalid={Boolean(fieldErrors.email) || undefined}
          aria-describedby={fieldErrors.email ? "email-error" : undefined}
          className="mt-2 border-white/15 bg-transparent px-4 py-3 text-sm text-ink placeholder:text-white/30 focus-visible:border-coral focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <InlineFieldError id="email-error" message={fieldErrors.email} />
      </div>

      {/* Password */}
      <div>
        <div className="flex items-center justify-between">
          <label
            htmlFor="password"
            className="font-mono-label text-xs uppercase tracking-wider text-ink-soft"
          >
            Password
          </label>

          <a
            href="/forgot-password"
            className="text-xs text-coral transition-opacity hover:opacity-80"
          >
            Forgot password?
          </a>
        </div>

        <div className="relative mt-2">
          <Input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              setFieldErrors((previous) => clearFieldError(previous, "password"));
            }}
            autoComplete="current-password"
            required
            disabled={isLoading}
            aria-invalid={Boolean(fieldErrors.password) || undefined}
            aria-describedby={fieldErrors.password ? "password-error" : undefined}
            className="border-white/15 bg-transparent px-4 py-3 pr-12 text-sm text-ink focus-visible:border-coral focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50"
          />

          <button
            type="button"
            onClick={() => setShowPassword((prev) => !prev)}
            disabled={isLoading}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex items-center px-4 text-ink-soft transition-colors hover:text-coral disabled:cursor-not-allowed disabled:opacity-50"
          >
            {showPassword ? (
              <EyeOff className="size-4" />
            ) : (
              <Eye className="size-4" />
            )}
          </button>
        </div>
        <InlineFieldError id="password-error" message={fieldErrors.password} />
      </div>

      <InlineFormError message={error} />

      {/* Submit */}
      <button
        type="submit"
        disabled={isLoading}
        className="w-full border border-coral bg-coral px-4 py-3 font-mono-label text-xs uppercase tracking-[0.15em] text-background transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? "Signing in..." : "Sign in"}
      </button>
    </form>
  );
}
