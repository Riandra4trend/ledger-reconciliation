import { addDays, contractFee, ITEM_KIND, PROVIDER_PROFILE, type TProvider, toWibDate } from "@lr/contracts";
import type { TEngineItem, TEngineLine } from "./types";

export type TCaptureFixture = {
	readonly id: string;
	readonly provider: TProvider;
	readonly gross: number;
	readonly at: string;
	readonly references?: ReadonlyArray<string>;
};

export const captureItem = (fixture: TCaptureFixture): TEngineItem => {
	const profile = PROVIDER_PROFILE[fixture.provider];
	const fee = contractFee(fixture.provider, fixture.gross);
	const capturedOn = toWibDate(new Date(fixture.at));
	const expectedOn = addDays(capturedOn, profile.settlementLagDays);
	return {
		id: fixture.id,
		kind: ITEM_KIND.CAPTURE,
		provider: fixture.provider,
		references: fixture.references ?? [fixture.id],
		expectedAmount: fixture.gross - fee,
		grossAmount: fixture.gross,
		feeAmount: fee,
		occurredAt: new Date(fixture.at).toISOString(),
		expectedOn,
		windowEnd: addDays(expectedOn, profile.settlementGraceDays),
	};
};

export const batchItem = (
	batchId: string,
	provider: TProvider,
	net: number,
	payoutDate: string,
	gross: number = net,
): TEngineItem => ({
	id: `batch:${batchId}`,
	kind: ITEM_KIND.SETTLEMENT_BATCH,
	provider,
	references: [batchId],
	expectedAmount: net,
	grossAmount: gross,
	feeAmount: gross - net,
	occurredAt: new Date(`${payoutDate}T00:00:00+07:00`).toISOString(),
	expectedOn: payoutDate,
	windowEnd: addDays(payoutDate, PROVIDER_PROFILE[provider].settlementGraceDays),
});

export const statementLine = (
	id: string,
	bookedOn: string,
	amount: number,
	description: string,
): TEngineLine => ({
	id,
	bookedOn,
	amount,
	description,
});
