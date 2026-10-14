import {
	PAYMENT_EVENT_TYPE,
	PAYMENT_STATUS,
	type TPaymentEventType,
	type TPaymentStatus,
	TRANSITION_OUTCOME,
	type TTransitionOutcome,
} from "@lr/contracts";
import { match, P } from "ts-pattern";

export type TIntentState = {
	readonly status: TPaymentStatus;
	readonly amount: number;
	readonly amountPaid: number;
	readonly amountRefunded: number;
};

export const EFFECT = {
	CAPTURE: "capture",
	REFUND: "refund",
} as const;

export type TEffect =
	| {
			readonly type: typeof EFFECT.CAPTURE;
			readonly gross: number;
			readonly applied: number;
			readonly excess: number;
	  }
	| { readonly type: typeof EFFECT.REFUND; readonly amount: number };

export type TTransition = {
	readonly next: TIntentState;
	readonly outcome: TTransitionOutcome;
	readonly effects: ReadonlyArray<TEffect>;
};

export type TTransitionEvent = {
	readonly type: TPaymentEventType;
	readonly amount: number;
	readonly knownTransaction: boolean;
};

const unchanged = (state: TIntentState, outcome: TTransitionOutcome): TTransition => ({
	next: state,
	outcome,
	effects: [],
});

const capture = (state: TIntentState, gross: number): TTransition => {
	const applied = Math.min(gross, Math.max(state.amount - state.amountPaid, 0));
	return {
		next: {
			...state,
			amountPaid: state.amountPaid + gross,
			status:
				state.amountPaid + applied >= state.amount ? PAYMENT_STATUS.PAID : PAYMENT_STATUS.PARTIALLY_PAID,
		},
		outcome: TRANSITION_OUTCOME.APPLIED,
		effects: [{ type: EFFECT.CAPTURE, gross, applied, excess: gross - applied }],
	};
};

const duplicatePayment = (state: TIntentState, gross: number): TTransition => ({
	next: { ...state, amountPaid: state.amountPaid + gross },
	outcome: TRANSITION_OUTCOME.DUPLICATE_PAYMENT,
	effects: [{ type: EFFECT.CAPTURE, gross, applied: 0, excess: gross }],
});

const refund = (state: TIntentState, amount: number): TTransition => {
	const amountRefunded = state.amountRefunded + amount;
	return {
		next: {
			...state,
			amountRefunded,
			status: amountRefunded >= state.amountPaid ? PAYMENT_STATUS.REFUNDED : state.status,
		},
		outcome: TRANSITION_OUTCOME.APPLIED,
		effects: [{ type: EFFECT.REFUND, amount }],
	};
};

const close = (state: TIntentState, type: TPaymentEventType): TTransition => ({
	next: {
		...state,
		status: type === PAYMENT_EVENT_TYPE.FAILED ? PAYMENT_STATUS.FAILED : PAYMENT_STATUS.EXPIRED,
	},
	outcome: TRANSITION_OUTCOME.APPLIED,
	effects: [],
});

const OPEN = P.union(
	PAYMENT_STATUS.PENDING,
	PAYMENT_STATUS.PARTIALLY_PAID,
	PAYMENT_STATUS.EXPIRED,
	PAYMENT_STATUS.FAILED,
);
const SETTLED = P.union(PAYMENT_STATUS.PAID, PAYMENT_STATUS.REFUNDED);
const UNPAID = P.union(PAYMENT_STATUS.PENDING, PAYMENT_STATUS.EXPIRED, PAYMENT_STATUS.FAILED);
const CLOSING = P.union(PAYMENT_EVENT_TYPE.FAILED, PAYMENT_EVENT_TYPE.EXPIRED);

export const transition = (state: TIntentState, event: TTransitionEvent): TTransition =>
	match({ type: event.type, status: state.status, known: event.knownTransaction })
		.with({ known: true }, (): TTransition => unchanged(state, TRANSITION_OUTCOME.DUPLICATE_TRANSACTION))
		.with(
			{ type: PAYMENT_EVENT_TYPE.SUCCEEDED, status: OPEN },
			(): TTransition => capture(state, event.amount),
		)
		.with(
			{ type: PAYMENT_EVENT_TYPE.SUCCEEDED, status: SETTLED },
			(): TTransition => duplicatePayment(state, event.amount),
		)
		.with({ type: CLOSING, status: PAYMENT_STATUS.PENDING }, (): TTransition => close(state, event.type))
		.with({ type: CLOSING }, (): TTransition => unchanged(state, TRANSITION_OUTCOME.IGNORED_STALE))
		.with(
			{
				type: PAYMENT_EVENT_TYPE.REFUNDED,
				status: P.union(PAYMENT_STATUS.PAID, PAYMENT_STATUS.PARTIALLY_PAID),
			},
			(): TTransition => refund(state, event.amount),
		)
		.with(
			{ type: PAYMENT_EVENT_TYPE.REFUNDED, status: UNPAID },
			(): TTransition => unchanged(state, TRANSITION_OUTCOME.DEFERRED),
		)
		.with(
			{ type: PAYMENT_EVENT_TYPE.REFUNDED, status: PAYMENT_STATUS.REFUNDED },
			(): TTransition => unchanged(state, TRANSITION_OUTCOME.IGNORED_STALE),
		)
		.exhaustive();
