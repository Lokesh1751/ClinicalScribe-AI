"use client";

import { useState, type FormEvent } from "react";
import {
  Activity,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { isAxiosError } from "axios";
import { Button } from "@/components/ui/button";
import { useLogin } from "@/src/features/auth/auth.hooks";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const login = useLogin();

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!email.trim() || !password || login.isPending) return;

    login.mutate({
      email: email.trim(),
      password,
    });
  };

  const getErrorMessage = () => {
    if (!isAxiosError(login.error)) {
      return "Something went wrong. Please try again.";
    }

    switch (login.error.response?.status) {
      case 400:
        return "Please enter valid login credentials.";
      case 401:
        return "Invalid email or password.";
      case 429:
        return "Too many login attempts. Try again in a minute.";
      default:
        return "Unable to sign in. Please try again.";
    }
  };

  return (
    <main className="min-h-dvh flex items-center justify-center bg-[#f5f8f9] px-5 py-10">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2 mb-8">
          <Activity
            size={40}
            className="bg-teal-300 rounded-xl p-2 text-teal-950"
          />

          <span className="text-2xl font-semibold tracking-tight text-[#0e3038]">
            ClinicalScribe{" "}
            <span className="text-teal-600">AI</span>
          </span>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="mb-7">
            <h1 className="text-2xl font-semibold text-slate-900">
              Welcome back
            </h1>

            <p className="text-sm text-slate-500 mt-2">
              Sign in to your clinical documentation workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="email"
                className="text-sm font-medium text-slate-700"
              >
                Email address
              </label>

              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="email"
                  type="email"
                  placeholder="Enter your email"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={login.isPending}
                  maxLength={254}
                  required
                  className="w-full h-11 rounded-lg border border-slate-200 pl-10 pr-4 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="password"
                className="text-sm font-medium text-slate-700"
              >
                Password
              </label>

              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />

                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={login.isPending}
                  maxLength={128}
                  required
                  className="w-full h-11 rounded-lg border border-slate-200 px-10 text-sm outline-none transition focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />

                <button
                  type="button"
                  aria-label={
                    showPassword ? "Hide password" : "Show password"
                  }
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-teal-700 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            </div>

            {login.isError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
              >
                {getErrorMessage()}
              </div>
            )}

            <Button
              type="submit"
              disabled={
                !email.trim() ||
                !password ||
                login.isPending ||
                login.isSuccess
              }
              className="w-full h-11 bg-[#0e3038] hover:bg-teal-800 text-white rounded-lg cursor-pointer"
            >
              {login.isPending ? (
                <>
                  <LoaderCircle className="animate-spin" size={18} />
                  Signing in...
                </>
              ) : (
                "Sign in"
              )}
            </Button>
          </form>
        </div>

        <p className="mt-6 text-center text-xs text-slate-500">
          Demo environment · Synthetic patient data only
        </p>
      </div>
    </main>
  );
}