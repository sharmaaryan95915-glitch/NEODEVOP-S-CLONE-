"use client";

import { useState } from "react";
import { Eye, EyeOff, Wand2 } from "lucide-react";
import { Input } from "@/components/ui/field";

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz";
const DIGITS = "23456789";

/** Random, readable temporary password (letters + digits, no look-alikes). */
function generatePassword() {
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0]! % set.length];
  const chars = Array.from({ length: 7 }, () => pick(ALPHABET)).concat(Array.from({ length: 3 }, () => pick(DIGITS)));
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0]! % (i + 1);
    [chars[i], chars[j]] = [chars[j]!, chars[i]!];
  }
  return chars.join("");
}

export function PasswordInput({ name, error, autoComplete = "new-password" }: { name: string; error?: string; autoComplete?: string }) {
  const [value, setValue] = useState("");
  const [show, setShow] = useState(false);
  return (
    <div className="flex gap-2">
      <div className="relative flex-1">
        <Input
          name={name}
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoComplete={autoComplete}
          className="pr-12 font-mono"
          error={error}
          required
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute inset-y-0 right-1 my-1 grid w-10 place-items-center rounded-lg text-slate hover:bg-mist"
          aria-label={show ? "Hide password" : "Show password"}
        >
          {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
        </button>
      </div>
      <button
        type="button"
        onClick={() => { setValue(generatePassword()); setShow(true); }}
        className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink hover:bg-pay-50"
      >
        <Wand2 className="size-4" aria-hidden />
        Generate
      </button>
    </div>
  );
}
