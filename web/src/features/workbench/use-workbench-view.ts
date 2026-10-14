import {
	LINE_STATE,
	type TLineState,
	type TStatementImportWire,
	type TWorkbench,
	type TWorkbenchGroup,
	type TWorkbenchItem,
	type TWorkbenchLine,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { useState } from "react";
import { PARAM } from "../../app/routes";
import { useQueryParams } from "../../hooks/use-query-params";
import type { TPeriod } from "./use-workbench";

export const LINE_FILTER = { ALL: "all", ...LINE_STATE } as const;
export type TLineFilter = (typeof LINE_FILTER)[keyof typeof LINE_FILTER];

export const PERIOD_ALL = "all";

export type TPeriodOption = {
	readonly key: string;
	readonly from: string;
	readonly to: string;
};

export type TSelection = {
	readonly line: TWorkbenchLine | null;
	readonly group: TWorkbenchGroup | null;
	readonly items: ReadonlyArray<TWorkbenchItem>;
	readonly alternatives: ReadonlyArray<ReadonlyArray<TWorkbenchItem>>;
};

const FILTERS: ReadonlyArray<string> = [
	LINE_FILTER.ALL,
	LINE_STATE.SUGGESTED,
	LINE_STATE.EXCEPTION,
	LINE_STATE.UNMATCHED,
	LINE_STATE.MATCHED,
];

export const periodOptions = (
	statements: ReadonlyArray<TStatementImportWire>,
): ReadonlyArray<TPeriodOption> =>
	A.map(
		A.sortBy(statements, (row: TStatementImportWire): string => row.periodStart),
		(row: TStatementImportWire): TPeriodOption => ({
			key: `${row.periodStart}_${row.periodEnd}`,
			from: row.periodStart,
			to: row.periodEnd,
		}),
	);

export const periodOf = (options: ReadonlyArray<TPeriodOption>, key: string): TPeriod => {
	const option = A.find(options, (candidate: TPeriodOption): boolean => candidate.key === key);
	return option === undefined || option === null ? {} : { from: option.from, to: option.to };
};

export const filterLines = (
	lines: ReadonlyArray<TWorkbenchLine>,
	filter: string,
	search: string,
): ReadonlyArray<TWorkbenchLine> => {
	const needle = search.trim().toLowerCase();
	return A.filter(
		lines,
		(line: TWorkbenchLine): boolean =>
			(filter === LINE_FILTER.ALL || line.state === filter) &&
			(needle.length === 0 ||
				line.description.toLowerCase().includes(needle) ||
				String(line.amount).includes(needle)),
	);
};

export const countByState = (lines: ReadonlyArray<TWorkbenchLine>, state: TLineState): number =>
	A.length(A.filter(lines, (line: TWorkbenchLine): boolean => line.state === state));

export const selectionOf = (workbench: TWorkbench | undefined, lineId: string | null): TSelection => {
	const line =
		A.find(workbench?.lines ?? [], (candidate: TWorkbenchLine): boolean => candidate.id === lineId) ?? null;
	const group =
		A.find(
			workbench?.groups ?? [],
			(candidate: TWorkbenchGroup): boolean => candidate.id === line?.groupId,
		) ?? null;
	const itemsOf = (ids: ReadonlyArray<string>): ReadonlyArray<TWorkbenchItem> =>
		A.filter(workbench?.items ?? [], (item: TWorkbenchItem): boolean => A.includes(ids, item.id));
	return {
		line,
		group,
		items: itemsOf(group?.itemIds ?? []),
		alternatives: A.map(group?.alternatives ?? [], itemsOf),
	};
};

export type TWorkbenchView = {
	readonly filter: string;
	readonly setFilter: (value: string) => void;
	readonly periodKey: string;
	readonly setPeriodKey: (value: string) => void;
	readonly search: string;
	readonly setSearch: (value: string) => void;
	readonly visibleLines: ReadonlyArray<TWorkbenchLine>;
	readonly openItems: ReadonlyArray<TWorkbenchItem>;
	readonly selection: TSelection;
	readonly select: (id: string) => void;
};

export const usePeriodKey = (): string => {
	return useQueryParams().get(PARAM.PERIOD) ?? PERIOD_ALL;
};

export const useWorkbenchView = (workbench: TWorkbench | undefined): TWorkbenchView => {
	const query = useQueryParams();
	const [search, setSearch] = useState("");
	const filter = query.get(PARAM.STATE) ?? LINE_FILTER.ALL;
	const update = (key: string, value: string | null): void => query.write({ [key]: value });
	const lines = workbench?.lines ?? [];
	const firstSuggested =
		A.find(lines, (line: TWorkbenchLine): boolean => line.state === LINE_STATE.SUGGESTED)?.id ?? null;
	const lineId = query.get(PARAM.LINE) ?? firstSuggested;
	return {
		filter: A.includes(FILTERS, filter) ? filter : LINE_FILTER.ALL,
		setFilter: (value: string): void => update(PARAM.STATE, value === LINE_FILTER.ALL ? null : value),
		periodKey: query.get(PARAM.PERIOD) ?? PERIOD_ALL,
		setPeriodKey: (value: string): void => update(PARAM.PERIOD, value === PERIOD_ALL ? null : value),
		search,
		setSearch,
		visibleLines: filterLines(lines, filter, search),
		openItems: A.filter(workbench?.items ?? [], (item: TWorkbenchItem): boolean => item.groupId === null),
		selection: selectionOf(workbench, lineId),
		select: (id: string): void => update(PARAM.LINE, id),
	};
};
