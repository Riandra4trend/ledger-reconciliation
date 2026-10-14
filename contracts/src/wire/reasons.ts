import type { TReasonCode } from "../keys/reconciliation";

export type TReasonParams = Readonly<Record<string, string | number>>;

export type TReason = {
	readonly code: TReasonCode;
	readonly params: TReasonParams;
};
