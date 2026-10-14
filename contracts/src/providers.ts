import { ACCOUNT_CODE, type TAccountCode } from "./keys/ledger";
import {
	CHANNEL,
	PROVIDER,
	SETTLEMENT_MODE,
	type TChannel,
	type TProvider,
	type TSettlementMode,
} from "./keys/provider";

export type TProviderProfile = {
	readonly provider: TProvider;
	readonly channel: TChannel;
	readonly settlementMode: TSettlementMode;
	readonly feeBasisPoints: number;
	readonly feeFlat: number;
	readonly settlementLagDays: number;
	readonly settlementGraceDays: number;
	readonly cutoffHourWib: number;
	readonly clearingAccount: TAccountCode;
	readonly feeAccount: TAccountCode;
};

const BASIS_POINTS = 10_000;

export const PROVIDER_PROFILE: Readonly<Record<TProvider, TProviderProfile>> = {
	[PROVIDER.QRIS]: {
		provider: PROVIDER.QRIS,
		channel: CHANNEL.QRIS,
		settlementMode: SETTLEMENT_MODE.BATCH,
		feeBasisPoints: 70,
		feeFlat: 0,
		settlementLagDays: 1,
		settlementGraceDays: 2,
		cutoffHourWib: 0,
		clearingAccount: ACCOUNT_CODE.CLEARING_QRIS,
		feeAccount: ACCOUNT_CODE.MDR_QRIS,
	},
	[PROVIDER.VA]: {
		provider: PROVIDER.VA,
		channel: CHANNEL.VIRTUAL_ACCOUNT,
		settlementMode: SETTLEMENT_MODE.DIRECT,
		feeBasisPoints: 0,
		feeFlat: 4_000,
		settlementLagDays: 0,
		settlementGraceDays: 1,
		cutoffHourWib: 0,
		clearingAccount: ACCOUNT_CODE.CLEARING_VA,
		feeAccount: ACCOUNT_CODE.MDR_VA,
	},
	[PROVIDER.EWALLET]: {
		provider: PROVIDER.EWALLET,
		channel: CHANNEL.EWALLET,
		settlementMode: SETTLEMENT_MODE.BATCH,
		feeBasisPoints: 150,
		feeFlat: 0,
		settlementLagDays: 1,
		settlementGraceDays: 2,
		cutoffHourWib: 0,
		clearingAccount: ACCOUNT_CODE.CLEARING_EWALLET,
		feeAccount: ACCOUNT_CODE.MDR_EWALLET,
	},
};

export const contractFee = (provider: TProvider, gross: number): number => {
	const profile = PROVIDER_PROFILE[provider];
	return Math.round((gross * profile.feeBasisPoints) / BASIS_POINTS) + profile.feeFlat;
};

export const expectedNet = (provider: TProvider, gross: number): number =>
	gross - contractFee(provider, gross);

export const basisPointsOf = (part: number, whole: number): number =>
	whole === 0 ? 0 : Math.round((part * BASIS_POINTS) / whole);
