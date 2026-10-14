import { PROVIDER, type TProvider } from "@lr/contracts";
import { ewalletAdapter } from "./ewallet";
import { qrisAdapter } from "./qris";
import type { TProviderAdapter } from "./types";
import { virtualAccountAdapter } from "./virtual-account";

export const PROVIDER_ADAPTERS: Readonly<Record<TProvider, TProviderAdapter>> = {
	[PROVIDER.QRIS]: qrisAdapter,
	[PROVIDER.VA]: virtualAccountAdapter,
	[PROVIDER.EWALLET]: ewalletAdapter,
};

export const WEBHOOK_PATH_PREFIX = "/webhooks/";

export const webhookPath = (provider: TProvider): string => `${WEBHOOK_PATH_PREFIX}${provider}`;
