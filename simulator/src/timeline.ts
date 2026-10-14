import { API_PATH, PROVIDER, wibDayStart } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { TClient } from "./client";
import { SCENARIO } from "./config";
import { settlementText, statementFiles, type TTextFile } from "./files";
import { DELIVERY_KIND, type TDelivery, type TPlannedPayment } from "./plan-types";
import { settlementFiles, type TSettlementFile } from "./settlements";

export type TStep = {
	readonly at: Date;
	readonly order: number;
	readonly run: (client: TClient) => Promise<void>;
};

export type TSecrets = Readonly<Record<string, string>>;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const FORGED_SECRET = "attacker-guess-not-the-secret";
const ORDER = { INTENT: 0, DELIVERY: 1, IMPORT: 2, RUN: 3, DECISION: 4 } as const;
const IMPORT_HOUR = 9;
const HALF_HOUR = 30;

export const at = (day: string, hour: number, minute = 0): Date =>
	new Date(wibDayStart(day).getTime() + hour * HOUR + minute * MINUTE);

const intentSteps = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TStep> =>
	A.filterMap(plans, (plan: TPlannedPayment): TStep | undefined =>
		plan.orphan
			? undefined
			: {
					at: plan.createdAt,
					order: ORDER.INTENT,
					run: async (client: TClient): Promise<void> => {
						await client.post(API_PATH.PAYMENTS, {
							orderRef: plan.orderRef,
							provider: plan.provider,
							amount: plan.amount,
							allowPartial: plan.allowPartial,
							customerLabel: plan.payer,
							expiresAt: plan.expiresAt.toISOString(),
						});
					},
				},
	);

const deliverySteps = (deliveries: ReadonlyArray<TDelivery>, secrets: TSecrets): ReadonlyArray<TStep> =>
	A.map(
		deliveries,
		(delivery: TDelivery): TStep => ({
			at: delivery.at,
			order: ORDER.DELIVERY,
			run: async (client: TClient): Promise<void> => {
				const secret =
					delivery.kind === DELIVERY_KIND.FORGED ? FORGED_SECRET : (secrets[delivery.provider] ?? "");
				await client.webhook(delivery.provider, delivery.body, delivery.signedAt, secret);
			},
		}),
	);

const settlementSteps = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TStep> =>
	A.map(
		settlementFiles(plans),
		(file: TSettlementFile): TStep => ({
			at: at(file.payoutDate, IMPORT_HOUR, file.provider === PROVIDER.QRIS ? 0 : HALF_HOUR),
			order: ORDER.IMPORT,
			run: async (client: TClient): Promise<void> => {
				await client.post(API_PATH.IMPORT_SETTLEMENT, { provider: file.provider, ...settlementText(file) });
			},
		}),
	);

const statementSteps = (plans: ReadonlyArray<TPlannedPayment>): ReadonlyArray<TStep> => {
	const files = statementFiles(plans);
	const importStep = (when: Date, file: TTextFile): TStep => ({
		at: when,
		order: ORDER.IMPORT,
		run: async (client: TClient): Promise<void> => {
			await client.post(API_PATH.IMPORT_STATEMENT, file);
		},
	});
	const runStep = (when: Date): TStep => ({
		at: when,
		order: ORDER.RUN,
		run: async (client: TClient): Promise<void> => {
			await client.post(API_PATH.RUN, {});
		},
	});
	return [
		importStep(at(SCENARIO.FIRST_REVIEW_DAY, 8, 30), files.first),
		runStep(at(SCENARIO.FIRST_REVIEW_DAY, 8, 45)),
		importStep(at(SCENARIO.SECOND_REVIEW_DAY, 8, 30), files.second),
		runStep(at(SCENARIO.SECOND_REVIEW_DAY, 8, 40)),
	];
};

export const buildTimeline = (
	plans: ReadonlyArray<TPlannedPayment>,
	deliveries: ReadonlyArray<TDelivery>,
	secrets: TSecrets,
	decisions: ReadonlyArray<TStep>,
): ReadonlyArray<TStep> =>
	A.sort(
		[
			...intentSteps(plans),
			...deliverySteps(deliveries, secrets),
			...settlementSteps(plans),
			...statementSteps(plans),
			...decisions,
		],
		(left: TStep, right: TStep): number => left.at.getTime() - right.at.getTime() || left.order - right.order,
	);
