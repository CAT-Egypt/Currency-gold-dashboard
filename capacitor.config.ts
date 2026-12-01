import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.parity.currencygold",
  appName: "Parity",
  webDir: "dist",
  backgroundColor: "#090a0b",
  ios: {
    contentInset: "never",
    backgroundColor: "#090a0b",
  },
  plugins: {
    // Sends fetch() through native networking, so APIs without CORS headers
    // (Yahoo Finance history) work inside the app without a proxy.
    CapacitorHttp: { enabled: true },
    // Show price-alert banners even while Parity is open.
    LocalNotifications: { presentationOptions: ["banner", "list", "sound"] },
  },
};

export default config;
