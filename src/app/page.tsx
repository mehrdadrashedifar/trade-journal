"use client";

import { JournalApp } from "@/components/journal/app-shell";
import { ServiceWorkerRegister } from "@/app/sw-register";

export default function Home() {
  return (
    <>
      <ServiceWorkerRegister />
      <JournalApp />
    </>
  );
}
