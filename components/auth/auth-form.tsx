"use client";

import { useActionState } from "react";
import { useState } from "react";
import { signIn, signUp, type ActionResult } from "@/actions/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mascot } from "@/components/mascot/mascot";

const initialState: ActionResult = { error: null };

export function AuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [signInState, signInFormAction, isSigningIn] = useActionState(
    signIn,
    initialState
  );
  const [signUpState, signUpFormAction, isSigningUp] = useActionState(
    signUp,
    initialState
  );

  const state = mode === "signin" ? signInState : signUpState;
  const formAction = mode === "signin" ? signInFormAction : signUpFormAction;
  const isPending = mode === "signin" ? isSigningIn : isSigningUp;

  return (
    <>
    {/* Panel kiri — cuma desktop */}
    <section className="theme-card-shell relative hidden flex-col justify-between overflow-hidden p-12 lg:flex">
      <p className="font-display text-xl font-semibold">Money Tracker</p>
      <div className="max-w-md">
        <Mascot className="mb-8 h-44 w-44" mood="happy" bubble="right" greet="Hai! Aku Cemong. Tap aku deh!" />
        <h1 className="font-display text-5xl font-semibold leading-[1.05] tracking-tight">
          Uang berdua,
          <br />
          <span className="italic">tercatat rapi.</span>
        </h1>
        <p className="mt-4 text-base text-hero-ink/75">
          Nyatet 3 detik, jalan walau offline, sinkron otomatis ke pasangan.
        </p>
      </div>
      <p className="text-xs text-hero-ink/60">Data tersimpan di device-mu dulu, baru disinkron.</p>
    </section>

    <div className="flex items-center justify-center px-6 py-12">
    <div className="w-full max-w-sm">
      <div className="mb-8 flex flex-col items-center text-center lg:items-start lg:text-left">
        <Mascot className="mb-3 h-24 w-24 lg:hidden" mood="happy" bubble="right" greet="Hai! Aku Cemong!" />
        <p className="font-display text-[2rem] font-semibold leading-tight text-ink">
          {mode === "signin" ? "Selamat datang lagi" : "Mulai nyatet bareng"}
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          {mode === "signin" ? "Masuk buat lanjut nyatet keuangan kalian." : "Bikin akun, gratis & cuma butuh semenit."}
        </p>
      </div>

      <div className="mb-6 flex rounded-2xl bg-surface-muted p-1">
        <button
          type="button"
          onClick={() => setMode("signin")}
          className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition-colors ${
            mode === "signin" ? "bg-surface text-ink shadow-sm" : "text-ink-muted"
          }`}
        >
          Masuk
        </button>
        <button
          type="button"
          onClick={() => setMode("signup")}
          className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition-colors ${
            mode === "signup" ? "bg-surface text-ink shadow-sm" : "text-ink-muted"
          }`}
        >
          Daftar
        </button>
      </div>

      <form action={formAction} className="space-y-4">
        {mode === "signup" && (
          <div className="space-y-1.5">
            <Label htmlFor="name">Nama</Label>
            <Input id="name" name="name" placeholder="Nama kamu" required />
          </div>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            placeholder="kamu@email.com"
            required
            autoComplete="email"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="Minimal 8 karakter"
            required
            minLength={8}
            autoComplete={mode === "signin" ? "current-password" : "new-password"}
          />
        </div>

        {state.error && (
          <p className="rounded-xl bg-expense-soft px-3 py-2 text-sm text-expense">
            {state.error}
          </p>
        )}

        <Button type="submit" size="lg" className="w-full" disabled={isPending}>
          {isPending
            ? "Memproses..."
            : mode === "signin"
              ? "Masuk"
              : "Buat akun"}
        </Button>
      </form>
    </div>
    </div>
    </>
  );
}
