import { initializeApp, getApps, cert } from "firebase-admin/app";
import { applicationDefault } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const PROJECT_ID = "youversion-marketing";

if (!getApps().length) {
  try {
    initializeApp({
      projectId: PROJECT_ID,
      credential: applicationDefault(),
    });
  } catch (defaultCredentialError) {
    console.warn(
      "[firebase-admin] application default credentials unavailable, falling back",
      defaultCredentialError,
    );
    if (process.env.FIREBASE_SERVICE_ACCOUNT) {
      try {
        const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
        initializeApp({
          projectId: PROJECT_ID,
          credential: cert(serviceAccount),
        });
      } catch (parseError) {
        console.error("[firebase-admin] failed to parse FIREBASE_SERVICE_ACCOUNT", parseError);
        throw new Error(
          "Firebase Admin SDK initialization failed. Please configure credentials.",
        );
      }
    } else {
      console.warn(
        "[firebase-admin] no credentials found. Initializing with project ID only.",
      );
      console.warn("To enable Firestore-backed admin features locally, run:");
      console.warn("  gcloud auth application-default login");
      console.warn(
        "Or set GOOGLE_APPLICATION_CREDENTIALS to a service account JSON file.",
      );
      console.warn(
        "Or set FIREBASE_SERVICE_ACCOUNT environment variable with service account JSON.",
      );

      initializeApp({
        projectId: PROJECT_ID,
      });
    }
  }
}

export const adminDb = getFirestore();
