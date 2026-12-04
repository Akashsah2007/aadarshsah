/// <reference types="vite/client" />
import type { SitePayload } from "@/lib/payloads";

declare global {
  interface Window {
    /** Site content embedded by the server in the first HTML response. */
    __BOOT__?: SitePayload;
  }
}

export {};
