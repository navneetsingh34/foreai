import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Profile } from "@/components/profile/Profile";

export const metadata: Metadata = { title: "My profile · FOREAI" };

export default function ProfilePage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-page px-4 py-10 md:px-10 md:py-16">
        {/* The collection being viewed is in the URL (?collection=), read on the client. */}
        <Suspense fallback={null}>
          <Profile />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
