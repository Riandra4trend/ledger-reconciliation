import type {
	TDecisionWire,
	TImportHistoryWire,
	TManualMatchBody,
	TMatchRunWire,
	TWorkbench,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import {
	type UseMutationResult,
	type UseQueryResult,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { apiGet, apiPost, withQuery } from "../../lib/api";
import { ACTION_PATH, API_PATH, memberPath, QUERY_KEY } from "../../lib/query-keys";

export type TPeriod = {
	readonly from?: string;
	readonly to?: string;
};

const LEDGER_KEYS: ReadonlyArray<string> = [
	QUERY_KEY.WORKBENCH,
	QUERY_KEY.EXCEPTIONS,
	QUERY_KEY.EXCEPTION,
	QUERY_KEY.JOURNALS,
	QUERY_KEY.ACCOUNTS,
	QUERY_KEY.CASH,
	QUERY_KEY.FEES,
	QUERY_KEY.AGEING,
];

export const useInvalidateLedger = (): (() => Promise<void>) => {
	const client = useQueryClient();
	return async (): Promise<void> => {
		await Promise.all(
			A.map(LEDGER_KEYS, (key: string): Promise<void> => client.invalidateQueries({ queryKey: [key] })),
		);
	};
};

export const useWorkbench = (period: TPeriod): UseQueryResult<TWorkbench> =>
	useQuery({
		queryKey: [QUERY_KEY.WORKBENCH, period.from ?? null, period.to ?? null],
		queryFn: (): Promise<TWorkbench> =>
			apiGet<TWorkbench>(withQuery(API_PATH.WORKBENCH, { from: period.from, to: period.to })),
		placeholderData: (previous): TWorkbench | undefined => previous,
	});

export const useStatementPeriods = (): UseQueryResult<TImportHistoryWire> =>
	useQuery({
		queryKey: [QUERY_KEY.IMPORTS],
		queryFn: (): Promise<TImportHistoryWire> => apiGet<TImportHistoryWire>(API_PATH.IMPORTS),
	});

export const useRunMatching = (): UseMutationResult<TMatchRunWire, Error, void> => {
	const invalidate = useInvalidateLedger();
	return useMutation({
		mutationFn: (): Promise<TMatchRunWire> => apiPost<TMatchRunWire>(API_PATH.RUN, {}),
		onSuccess: invalidate,
	});
};

export const useDecision = (action: string): UseMutationResult<TDecisionWire, Error, number> => {
	const invalidate = useInvalidateLedger();
	return useMutation({
		mutationFn: (groupId: number): Promise<TDecisionWire> =>
			apiPost<TDecisionWire>(memberPath(API_PATH.MATCHES, groupId, action), {}),
		onSuccess: invalidate,
	});
};

export const useConfirmMatch = (): UseMutationResult<TDecisionWire, Error, number> =>
	useDecision(ACTION_PATH.CONFIRM);
export const useRejectMatch = (): UseMutationResult<TDecisionWire, Error, number> =>
	useDecision(ACTION_PATH.REJECT);

export const useManualMatch = (): UseMutationResult<TDecisionWire, Error, TManualMatchBody> => {
	const invalidate = useInvalidateLedger();
	return useMutation({
		mutationFn: (body: TManualMatchBody): Promise<TDecisionWire> =>
			apiPost<TDecisionWire>(API_PATH.MATCHES, body),
		onSuccess: invalidate,
	});
};
