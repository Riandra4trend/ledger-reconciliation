import { LINE_STATE, type TLineState, type TWorkbenchLine } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { Search } from "lucide-react";
import type { FC, ReactElement } from "react";
import { Input, Select } from "../../components/ui/fields";
import { Segmented, type TSegment } from "../../components/ui/segmented";
import { StateIcon } from "../../components/ui/status-badge";
import { formatShortDate } from "../../lib/format";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { LINE_STATE_LABEL } from "../../messages/labels/message";
import { WORKBENCH_MESSAGE } from "../../messages/workbench/message";
import {
	countByState,
	LINE_FILTER,
	PERIOD_ALL,
	type TPeriodOption,
	type TWorkbenchView,
} from "./use-workbench-view";

export type TWorkbenchToolbarProps = {
	readonly view: TWorkbenchView;
	readonly lines: ReadonlyArray<TWorkbenchLine>;
	readonly periods: ReadonlyArray<TPeriodOption>;
};

const STATES = [
	LINE_STATE.SUGGESTED,
	LINE_STATE.EXCEPTION,
	LINE_STATE.UNMATCHED,
	LINE_STATE.MATCHED,
] as const;

export const WorkbenchToolbar: FC<TWorkbenchToolbarProps> = (props): ReactElement => {
	const segments: ReadonlyArray<TSegment> = [
		{ value: LINE_FILTER.ALL, label: COMMON_MESSAGE.ALL, count: A.length(props.lines) },
		...A.map(
			STATES,
			(state: TLineState): TSegment => ({
				value: state,
				label: LINE_STATE_LABEL[state],
				count: countByState(props.lines, state),
				icon: <StateIcon state={state} />,
			}),
		),
	];
	return (
		<div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
			<Segmented
				label={WORKBENCH_MESSAGE.STATE_FILTER}
				segments={segments}
				value={props.view.filter}
				onChange={props.view.setFilter}
			/>
			<div className="flex flex-col gap-2 sm:flex-row">
				<Select
					aria-label={WORKBENCH_MESSAGE.PERIOD}
					value={props.view.periodKey}
					onChange={(event): void => props.view.setPeriodKey(event.target.value)}
				>
					<option value={PERIOD_ALL}>{WORKBENCH_MESSAGE.PERIOD_ALL}</option>
					{A.map(
						props.periods,
						(period: TPeriodOption): ReactElement => (
							<option key={period.key} value={period.key}>
								{WORKBENCH_MESSAGE.PERIOD_RANGE(formatShortDate(period.from), formatShortDate(period.to))}
							</option>
						),
					)}
				</Select>
				<div className="relative">
					<Search
						aria-hidden
						size={16}
						className="pointer-events-none absolute top-2.5 left-2.5 text-ink-subtle"
					/>
					<Input
						type="search"
						aria-label={WORKBENCH_MESSAGE.SEARCH}
						placeholder={WORKBENCH_MESSAGE.SEARCH}
						value={props.view.search}
						onChange={(event): void => props.view.setSearch(event.target.value)}
						className="w-full pl-8 sm:w-72"
					/>
				</div>
			</div>
		</div>
	);
};
