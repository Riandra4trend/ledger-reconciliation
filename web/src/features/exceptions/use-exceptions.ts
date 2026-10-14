import type { TExceptionPageWire, TExceptionWire, TResolveBody } from "@lr/contracts";
import { type UseMutationResult, type UseQueryResult, useMutation, useQuery } from "@tanstack/react-query";
import { apiGet, apiPost, withQuery } from "../../lib/api";
import { ACTION_PATH, API_PATH, memberPath, QUERY_KEY } from "../../lib/query-keys";
import { useInvalidateLedger } from "../workbench/use-workbench";

export type TExceptionFilter = {
	readonly view: string;
	readonly kind: string | null;
};

const PAGE_SIZE = 200;

export const useExceptions = (filter: TExceptionFilter): UseQueryResult<TExceptionPageWire> =>
	useQuery({
		queryKey: [QUERY_KEY.EXCEPTIONS, filter.view, filter.kind],
		queryFn: (): Promise<TExceptionPageWire> =>
			apiGet<TExceptionPageWire>(
				withQuery(API_PATH.EXCEPTIONS, {
					view: filter.view,
					kind: filter.kind ?? undefined,
					limit: PAGE_SIZE,
				}),
			),
		placeholderData: (previous: TExceptionPageWire | undefined): TExceptionPageWire | undefined => previous,
	});

export const useException = (id: number | null): UseQueryResult<TExceptionWire> =>
	useQuery({
		queryKey: [QUERY_KEY.EXCEPTION, id],
		queryFn: (): Promise<TExceptionWire> => apiGet<TExceptionWire>(memberPath(API_PATH.EXCEPTIONS, id ?? 0)),
		enabled: id !== null,
	});

export type TAssignInput = {
	readonly id: number;
	readonly assignee: string;
};

export const useAssignException = (): UseMutationResult<TExceptionWire, Error, TAssignInput> => {
	const invalidate = useInvalidateLedger();
	return useMutation({
		mutationFn: (input: TAssignInput): Promise<TExceptionWire> =>
			apiPost<TExceptionWire>(memberPath(API_PATH.EXCEPTIONS, input.id, ACTION_PATH.ASSIGN), {
				assignee: input.assignee,
			}),
		onSuccess: invalidate,
	});
};

export type TResolveInput = TResolveBody & {
	readonly id: number;
};

export const useResolveException = (): UseMutationResult<TExceptionWire, Error, TResolveInput> => {
	const invalidate = useInvalidateLedger();
	return useMutation({
		mutationFn: (input: TResolveInput): Promise<TExceptionWire> =>
			apiPost<TExceptionWire>(memberPath(API_PATH.EXCEPTIONS, input.id, ACTION_PATH.RESOLVE), {
				action: input.action,
				note: input.note,
			}),
		onSuccess: invalidate,
	});
};
