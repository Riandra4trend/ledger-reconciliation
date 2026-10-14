import type { TExceptionPageWire, TMeta } from "@lr/contracts";
import { type UseQueryResult, useQuery } from "@tanstack/react-query";
import { apiGet, withQuery } from "../lib/api";
import { API_PATH, QUERY_KEY } from "../lib/query-keys";

const META_STALE_MS = 60_000;
const ACTIVE = "active";

export const useMeta = (): UseQueryResult<TMeta> =>
	useQuery({
		queryKey: [QUERY_KEY.META],
		queryFn: (): Promise<TMeta> => apiGet<TMeta>(API_PATH.META),
		staleTime: META_STALE_MS,
	});

export const useActiveExceptionCount = (): number | null => {
	const query = useQuery({
		queryKey: [QUERY_KEY.EXCEPTIONS, ACTIVE, 1],
		queryFn: (): Promise<TExceptionPageWire> =>
			apiGet<TExceptionPageWire>(withQuery(API_PATH.EXCEPTIONS, { view: ACTIVE, limit: 1 })),
	});
	return query.data?.total ?? null;
};
