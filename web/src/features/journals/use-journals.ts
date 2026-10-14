import type { TAccountBalanceWire, TJournalSummaryWire, TJournalWire, TPage } from "@lr/contracts";
import { type UseMutationResult, type UseQueryResult, useMutation, useQuery } from "@tanstack/react-query";
import { apiGet, apiPost, withQuery } from "../../lib/api";
import { ACTION_PATH, API_PATH, memberPath, QUERY_KEY } from "../../lib/query-keys";
import { useInvalidateLedger } from "../workbench/use-workbench";

export type TJournalFilter = {
	readonly q: string;
	readonly kind: string;
	readonly account: string;
	readonly from: string;
	readonly to: string;
	readonly page: number;
};

export const JOURNAL_PAGE_SIZE = 25;

export type TReverseInput = {
	readonly id: number;
	readonly reason: string;
};

export const useJournals = (filter: TJournalFilter): UseQueryResult<TPage<TJournalSummaryWire>> =>
	useQuery({
		queryKey: [QUERY_KEY.JOURNALS, filter],
		queryFn: (): Promise<TPage<TJournalSummaryWire>> =>
			apiGet<TPage<TJournalSummaryWire>>(
				withQuery(API_PATH.JOURNALS, {
					q: filter.q,
					kind: filter.kind,
					account: filter.account,
					from: filter.from,
					to: filter.to,
					limit: JOURNAL_PAGE_SIZE,
					offset: filter.page * JOURNAL_PAGE_SIZE,
				}),
			),
		placeholderData: (
			previous: TPage<TJournalSummaryWire> | undefined,
		): TPage<TJournalSummaryWire> | undefined => previous,
	});

export const useJournal = (id: number | null): UseQueryResult<TJournalWire> =>
	useQuery({
		queryKey: [QUERY_KEY.JOURNAL, id],
		queryFn: (): Promise<TJournalWire> => apiGet<TJournalWire>(memberPath(API_PATH.JOURNALS, id ?? 0)),
		enabled: id !== null,
	});

export const useAccounts = (): UseQueryResult<ReadonlyArray<TAccountBalanceWire>> =>
	useQuery({
		queryKey: [QUERY_KEY.ACCOUNTS],
		queryFn: (): Promise<ReadonlyArray<TAccountBalanceWire>> =>
			apiGet<ReadonlyArray<TAccountBalanceWire>>(API_PATH.ACCOUNTS),
	});

export const useReverseJournal = (): UseMutationResult<TJournalWire, Error, TReverseInput> => {
	const invalidate = useInvalidateLedger();
	return useMutation({
		mutationFn: (input: TReverseInput): Promise<TJournalWire> =>
			apiPost<TJournalWire>(memberPath(API_PATH.JOURNALS, input.id, ACTION_PATH.REVERSE), {
				reason: input.reason,
			}),
		onSuccess: invalidate,
	});
};
