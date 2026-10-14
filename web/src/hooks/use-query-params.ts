import { A, D } from "@mobily/ts-belt";
import { useSearchParams } from "react-router";

export type TParamChanges = Readonly<Record<string, string | null>>;

export type TQueryParams = {
	readonly get: (key: string) => string | null;
	readonly write: (changes: TParamChanges) => void;
};

type TParamChange = readonly [string, string | null];

const applyChange = (params: URLSearchParams, change: TParamChange): void => {
	const [key, value] = change;
	if (value === null || value.length === 0) {
		params.delete(key);
		return;
	}
	params.set(key, value);
};

export const nextParams = (current: URLSearchParams, changes: TParamChanges): URLSearchParams => {
	const next = new URLSearchParams(current);
	A.forEach(D.toPairs(changes), (change: TParamChange): void => applyChange(next, change));
	return next;
};

export const useQueryParams = (): TQueryParams => {
	const [params, setParams] = useSearchParams();
	return {
		get: (key: string): string | null => params.get(key),
		write: (changes: TParamChanges): void => setParams(nextParams(params, changes), { replace: true }),
	};
};
