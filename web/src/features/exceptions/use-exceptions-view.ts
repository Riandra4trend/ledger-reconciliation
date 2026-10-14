import {
	EXCEPTION_KIND,
	EXCEPTION_STATUS,
	EXCEPTION_VIEW,
	type TExceptionKind,
	type TExceptionPageWire,
	type TExceptionWire,
} from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { PARAM } from "../../app/routes";
import type { TSegment } from "../../components/ui/segmented";
import { useQueryParams } from "../../hooks/use-query-params";
import { EXCEPTIONS_MESSAGE } from "../../messages/exceptions/message";
import { EXCEPTION_KIND_LABEL } from "../../messages/labels/message";
import { useException } from "./use-exceptions";

export const VIEW_OPTION = {
	ACTIVE: EXCEPTION_VIEW.ACTIVE,
	RESOLVED: EXCEPTION_STATUS.RESOLVED,
	ALL: EXCEPTION_VIEW.ALL,
} as const;

export const ALL_KINDS = "all";

const VIEWS: ReadonlyArray<string> = [VIEW_OPTION.ACTIVE, VIEW_OPTION.RESOLVED, VIEW_OPTION.ALL];
const COUNTED_KINDS: ReadonlyArray<TExceptionKind> = [
	EXCEPTION_KIND.UNMATCHED,
	EXCEPTION_KIND.AMOUNT_MISMATCH,
	EXCEPTION_KIND.DUPLICATE,
	EXCEPTION_KIND.LATE,
];
const KINDS: ReadonlyArray<string> = [ALL_KINDS, ...COUNTED_KINDS];

export type TExceptionsView = {
	readonly view: string;
	readonly setView: (value: string) => void;
	readonly kind: string;
	readonly setKind: (value: string) => void;
	readonly selectedId: number | null;
	readonly select: (id: number) => void;
};

export const useExceptionsView = (): TExceptionsView => {
	const query = useQueryParams();
	const set = (key: string, value: string | null): void => query.write({ [key]: value });
	const view = query.get(PARAM.VIEW) ?? VIEW_OPTION.ACTIVE;
	const kind = query.get(PARAM.KIND) ?? ALL_KINDS;
	const id = Number(query.get(PARAM.ID) ?? Number.NaN);
	return {
		view: A.includes(VIEWS, view) ? view : VIEW_OPTION.ACTIVE,
		setView: (value: string): void => set(PARAM.VIEW, value === VIEW_OPTION.ACTIVE ? null : value),
		kind: A.includes(KINDS, kind) ? kind : ALL_KINDS,
		setKind: (value: string): void => set(PARAM.KIND, value === ALL_KINDS ? null : value),
		selectedId: Number.isInteger(id) ? id : null,
		select: (value: number): void => set(PARAM.ID, String(value)),
	};
};

export const kindSegments = (counts: Readonly<Record<string, number>>): ReadonlyArray<TSegment> => [
	{
		value: ALL_KINDS,
		label: EXCEPTIONS_MESSAGE.ALL_KINDS,
		count: A.reduce(
			COUNTED_KINDS,
			0,
			(sum: number, kind: TExceptionKind): number => sum + (counts[kind] ?? 0),
		),
	},
	...A.map(
		COUNTED_KINDS,
		(kind: TExceptionKind): TSegment => ({
			value: kind,
			label: EXCEPTION_KIND_LABEL[kind],
			count: counts[kind] ?? 0,
		}),
	),
];

export const selectedException = (
	page: TExceptionPageWire | undefined,
	id: number | null,
): TExceptionWire | null =>
	A.find(page?.items ?? [], (row: TExceptionWire): boolean => row.id === id) ??
	A.head(page?.items ?? []) ??
	null;

export const useSelectedException = (
	page: TExceptionPageWire | undefined,
	id: number | null,
): TExceptionWire | null => {
	const listed = selectedException(page, id);
	const outside = id !== null && page !== undefined && listed?.id !== id;
	const single = useException(outside ? id : null);
	return outside ? (single.data ?? null) : listed;
};
