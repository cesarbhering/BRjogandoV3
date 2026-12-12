// The native part of @capacitor-firebase/messaging. Not imported from the package: its browser version needs
// Firebase's web library, and in a browser this app has no notifications.
import { registerPlugin } from "@capacitor/core";

export const FirebaseMessaging = registerPlugin("FirebaseMessaging");
