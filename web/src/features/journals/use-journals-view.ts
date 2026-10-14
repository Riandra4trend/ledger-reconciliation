import { A } from "@mobily/ts-belt";
import { PARAM } from "../../app/routes";
import { type TParamChanges, useQueryParams } from "../../hooks/use-query-params";
import type { TJournalFilter } from "./use-journals";

export type TJournalsView = {
	readonly filter: TJournalFilter;
	readonly selectedId: number | null;
	readonly set: (key: string, value: string) => void;
	readonly select: (id: number) => void;
	readonly page: (next: number) => void;
};

const FILTER_KEYS: ReadonlyArray<string> = [PARAM.QUERY, PARAM.KIND, PARAM.ACCOUNT, PARAM.FROM, PARAM.TO];

export const useJournalsView = (): TJournalsView => {
	const query = useQueryParams();
	const write = (changes: TParamChanges): void => query.write(changes);
	const id = Number(query.get(PARAM.ID) ?? Number.NaN);
	return {
		filter: {
			q: query.get(PARAM.QUERY) ?? "",
			kind: query.get(PARAM.KIND) ?? "",
			account: query.get(PARAM.ACCOUNT) ?? "",
			from: query.get(PARAM.FROM) ?? "",
			to: query.get(PARAM.TO) ?? "",
			page: Number(query.get(PARAM.PAGE) ?? 0),
		},
		selectedId: Number.isInteger(id) ? id : null,
		set: (key: string, value: string): void =>
			write(A.includes(FILTER_KEYS, key) ? { [key]: value, [PARAM.PAGE]: null } : { [key]: value }),
		select: (value: number): void => write({ [PARAM.ID]: String(value) }),
		page: (next: number): void => write({ [PARAM.PAGE]: next <= 0 ? null : String(next) }),
	};
};
