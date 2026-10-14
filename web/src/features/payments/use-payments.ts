import type { TPaymentDetailWire, TPaymentPageWire, TWebhookStatsWire } from "@lr/contracts";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { PARAM } from "../../app/routes";
import { useQueryParams } from "../../hooks/use-query-params";
import { apiGet, withQuery } from "../../lib/api";
import { API_PATH, memberPath, QUERY_KEY } from "../../lib/query-keys";

export type TPaymentFilter = {
	readonly q: string;
	readonly status: string;
	readonly provider: string;
};

export type TPaymentsView = {
	readonly filter: TPaymentFilter;
	readonly selectedId: number | null;
	readonly set: (key: string, value: string) => void;
	readonly select: (id: number) => void;
};

const PAGE_SIZE = 60;

export const usePaymentsView = (): TPaymentsView => {
	const query = useQueryParams();
	const set = (key: string, value: string): void => query.write({ [key]: value });
	const id = Number(query.get(PARAM.ID) ?? Number.NaN);
	return {
		filter: {
			q: query.get(PARAM.QUERY) ?? "",
			status: query.get(PARAM.STATUS) ?? "",
			provider: query.get(PARAM.PROVIDER) ?? "",
		},
		selectedId: Number.isInteger(id) ? id : null,
		set,
		select: (value: number): void => set(PARAM.ID, String(value)),
	};
};

export const usePayments = (filter: TPaymentFilter): UseQueryResult<TPaymentPageWire> =>
	useQuery({
		queryKey: [QUERY_KEY.PAYMENTS, filter],
		queryFn: (): Promise<TPaymentPageWire> =>
			apiGet<TPaymentPageWire>(
				withQuery(API_PATH.PAYMENTS, {
					q: filter.q,
					status: filter.status,
					provider: filter.provider,
					limit: PAGE_SIZE,
				}),
			),
		placeholderData: (previous: TPaymentPageWire | undefined): TPaymentPageWire | undefined => previous,
	});

export const usePayment = (id: number | null): UseQueryResult<TPaymentDetailWire> =>
	useQuery({
		queryKey: [QUERY_KEY.PAYMENT, id],
		queryFn: (): Promise<TPaymentDetailWire> =>
			apiGet<TPaymentDetailWire>(memberPath(API_PATH.PAYMENTS, id ?? 0)),
		enabled: id !== null,
	});

export const useWebhookStats = (): UseQueryResult<TWebhookStatsWire> =>
	useQuery({
		queryKey: [QUERY_KEY.WEBHOOK_STATS],
		queryFn: (): Promise<TWebhookStatsWire> => apiGet<TWebhookStatsWire>(API_PATH.WEBHOOK_STATS),
	});
