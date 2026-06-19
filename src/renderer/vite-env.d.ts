/// <reference types="vite/client" />

import type { MeridianApi } from "../shared/types";

declare global {
  interface Window {
    meridian: MeridianApi;
  }
}
