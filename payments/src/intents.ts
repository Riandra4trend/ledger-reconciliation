import { PAYMENT_STATUS, PROVIDER, type TPaymentStatus, type TProvider } from "@lr/contracts";
import { requireRow, type TClock } from "@lr/shared";
import type { TExecutor, TTx } from "@lr/shared/db";
import { eq } from "drizzle-orm";
import { paymentIntents, type TIntentRow } from "./db/schema";

export type TCreateIntentInput = {
	readonly orderRef: string;
	readonly provider: TProvider;
	readonly amount: number;
	readonly allowPartial: boolean;
	readonly customerLabel: string | null;
	readonly expiresAt: Date;
};

export type TPaymentIntent = {
	readonly id: number;
	readonly orderRef: string;
	readonly provider: TProvider;
	readonly amount: number;
	readonly allowPartial: boolean;
	readonly status: TPaymentStatus;
	readonly amountPaid: number;
	readonly amountRefunded: number;
	readonly vaNumber: string | null;
	readonly customerLabel: string | null;
	readonly expiresAt: Date;
	readonly createdAt: Date;
	readonly updatedAt: Date;
	readonly version: number;
};

const VA_PREFIX = "77701";
const VA_DIGITS = 11;
const ZERO = "0";

export const vaNumberFor = (intentId: number): string =>
	`${VA_PREFIX}${String(intentId).padStart(VA_DIGITS, ZERO)}`;

export const toIntent = (row: TIntentRow): TPaymentIntent => ({ ...row });

export const createPaymentIntent = async (
	db: TExecutor,
	input: TCreateIntentInput,
	clock: TClock,
): Promise<TPaymentIntent> =>
	db.transaction(async (tx: TTx): Promise<TPaymentIntent> => {
		const now = clock.now();
		const [created] = await tx
			.insert(paymentIntents)
			.values({
				orderRef: input.orderRef,
				provider: input.provider,
				amount: input.amount,
				allowPartial: input.allowPartial,
				status: PAYMENT_STATUS.PENDING,
				amountPaid: 0,
				amountRefunded: 0,
				customerLabel: input.customerLabel,
				expiresAt: input.expiresAt,
				createdAt: now,
				updatedAt: now,
				version: 1,
			})
			.returning();
		const row = requireRow(created);
		if (input.provider !== PROVIDER.VA) {
			return toIntent(row);
		}
		const [withVa] = await tx
			.update(paymentIntents)
			.set({ vaNumber: vaNumberFor(row.id) })
			.where(eq(paymentIntents.id, row.id))
			.returning();
		return toIntent(requireRow(withVa));
	});

export const findIntentByOrderRef = async (
	db: TExecutor,
	orderRef: string,
): Promise<TPaymentIntent | null> => {
	const [row] = await db.select().from(paymentIntents).where(eq(paymentIntents.orderRef, orderRef));
	return row === undefined ? null : toIntent(row);
};
