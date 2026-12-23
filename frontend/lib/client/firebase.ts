"use client";

import type { FirebaseApp } from "firebase/app";

/** Lazily initialised Firebase app (only loaded on pages that show the OTP form). */
let app: Promise<FirebaseApp> | null = null;

export function firebaseApp() {
  app ??= import("firebase/app").then(({ getApps, initializeApp }) =>
    getApps()[0] ??
    initializeApp({
      apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
      authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
      projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
      appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    }),
  );
  return app;
}
