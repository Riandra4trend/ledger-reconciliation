import { PROVIDERS, type TProvider } from "@lr/contracts";
import { z } from "zod";

const providerSchema = z.enum(PROVIDERS as unknown as [TProvider, ...TProvider[]]);
const rupiah = z.number().int().safe();

export const captureMessageSchema = z.object({
	intentId: z.number().int(),
	orderRef: z.string(),
	provider: providerSchema,
	providerTxnId: z.string(),
	gross: rupiah.positive(),
	applied: rupiah.nonnegative(),
	excess: rupiah.nonnegative(),
	capturedAt: z.iso.datetime(),
	vaNumber: z.string().nullable(),
});
export type TCaptureMessage = z.infer<typeof captureMessageSchema>;

export const refundMessageSchema = z.object({
	intentId: z.number().int(),
	orderRef: z.string(),
	provider: providerSchema,
	providerTxnId: z.string(),
	amount: rupiah.positive(),
	refundedAt: z.iso.datetime(),
});
export type TRefundMessage = z.infer<typeof refundMessageSchema>;

export const storedEventSchema = z.object({
	provider: providerSchema,
	eventId: z.string(),
	type: z.string(),
	orderRef: z.string().nullable(),
	vaNumber: z.string().nullable(),
	providerTxnId: z.string(),
	amount: rupiah.nullable(),
	occurredAt: z.iso.datetime(),
});
