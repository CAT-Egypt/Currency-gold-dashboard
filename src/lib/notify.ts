import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { LocalNotifications } from "@capacitor/local-notifications";

export type NotifyPermission = "granted" | "denied" | "prompt" | "unsupported";

const isNative = Capacitor.isNativePlatform();

// iOS needs a 32-bit integer id for every notification.
const nextId = () => Math.floor(Math.random() * 2_000_000_000) + 1;

export async function getNotifyPermission(): Promise<NotifyPermission> {
  if (isNative) {
    const { display } = await LocalNotifications.checkPermissions();
    return display === "granted" ? "granted" : display === "denied" ? "denied" : "prompt";
  }
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission === "default" ? "prompt" : Notification.permission;
}

export async function requestNotifyPermission(): Promise<NotifyPermission> {
  if (isNative) {
    const { display } = await LocalNotifications.requestPermissions();
    return display === "granted" ? "granted" : display === "denied" ? "denied" : "prompt";
  }
  if (typeof Notification === "undefined") return "unsupported";
  const result = await Notification.requestPermission();
  return result === "default" ? "prompt" : result;
}

export interface NotifyMessage {
  title: string;
  body: string;
}

/** Shows system notifications. `delaySeconds` lets you leave the app to see the banner. */
export async function sendNotifications(messages: NotifyMessage[], delaySeconds = 0): Promise<void> {
  if (!messages.length) return;
  if (isNative) {
    await LocalNotifications.schedule({
      notifications: messages.map((message) => ({
        id: nextId(),
        title: message.title,
        body: message.body,
        extra: { view: "alerts" },
        ...(delaySeconds > 0 ? { schedule: { at: new Date(Date.now() + delaySeconds * 1000) } } : {}),
      })),
    });
    return;
  }
  if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const show = () =>
    messages.forEach((message) => {
      try {
        new Notification(message.title, { body: message.body, icon: "./icon.svg" });
      } catch {
        // The in-app toast and activity entry still work.
      }
    });
  if (delaySeconds > 0) window.setTimeout(show, delaySeconds * 1000);
  else show();
}

/** Opens a screen when the user taps a notification (native only). */
export function onNotificationTap(handler: (view: string) => void): () => void {
  if (!isNative) return () => {};
  const listener = LocalNotifications.addListener("localNotificationActionPerformed", (action) => {
    const view = action.notification.extra?.view;
    handler(typeof view === "string" ? view : "alerts");
  });
  return () => {
    void listener.then((handle) => handle.remove());
  };
}

export function hapticTap(): void {
  if (isNative) void Haptics.impact({ style: ImpactStyle.Light });
  else if ("vibrate" in navigator) navigator.vibrate(18);
}

export function hapticAlert(): void {
  if (isNative) void Haptics.notification({ type: NotificationType.Warning });
  else if ("vibrate" in navigator) navigator.vibrate([35, 45, 35]);
}
