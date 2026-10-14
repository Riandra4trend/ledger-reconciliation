import type { TAgeing, TCashPosition, TFeeAnalysis } from "@lr/contracts";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { apiGet, withQuery } from "../../lib/api";
import { API_PATH, QUERY_KEY } from "../../lib/query-keys";

export type TReportRange = {
	readonly from?: string;
	readonly to?: string;
};

export const useCashPosition = (range: TReportRange): UseQueryResult<TCashPosition> =>
	useQuery({
		queryKey: [QUERY_KEY.CASH, range.from ?? null, range.to ?? null],
		queryFn: (): Promise<TCashPosition> =>
			apiGet<TCashPosition>(withQuery(API_PATH.CASH, { from: range.from, to: range.to })),
		placeholderData: (previous: TCashPosition | undefined): TCashPosition | undefined => previous,
	});

export const useFeeAnalysis = (range: TReportRange): UseQueryResult<TFeeAnalysis> =>
	useQuery({
		queryKey: [QUERY_KEY.FEES, range.from ?? null, range.to ?? null],
		queryFn: (): Promise<TFeeAnalysis> =>
			apiGet<TFeeAnalysis>(withQuery(API_PATH.FEES, { from: range.from, to: range.to })),
		placeholderData: (previous: TFeeAnalysis | undefined): TFeeAnalysis | undefined => previous,
	});

export const useAgeing = (asOf: string | undefined): UseQueryResult<TAgeing> =>
	useQuery({
		queryKey: [QUERY_KEY.AGEING, asOf ?? null],
		queryFn: (): Promise<TAgeing> => apiGet<TAgeing>(withQuery(API_PATH.AGEING, { asOf })),
	});
