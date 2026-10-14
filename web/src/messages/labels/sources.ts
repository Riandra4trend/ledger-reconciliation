import { SOURCE_TYPE, type TSourceType } from "@lr/contracts";

export const SOURCE_LABEL: Readonly<Record<TSourceType, string>> = {
	[SOURCE_TYPE.PAYMENT_CAPTURE]: "Payment webhook for order",
	[SOURCE_TYPE.PAYMENT_REFUND]: "Refund webhook for order",
	[SOURCE_TYPE.SETTLEMENT_BATCH]: "Settlement report batch",
	[SOURCE_TYPE.MATCH_GROUP]: "Bank match",
	[SOURCE_TYPE.EXCEPTION]: "Exception",
	[SOURCE_TYPE.JOURNAL]: "Journal",
	[SOURCE_TYPE.OPENING]: "Opening balance as of",
};
