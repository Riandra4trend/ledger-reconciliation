import { sumBy, type TWorkbenchItem } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { Link2 } from "lucide-react";
import type { FC, ReactElement } from "react";
import { Amount } from "../../components/ui/amount";
import { BUTTON_VARIANT, Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/states";
import { cn } from "../../lib/cn";
import { WORKBENCH_MESSAGE } from "../../messages/workbench/message";
import { ItemAmount, ItemSummary } from "./item-row";

export type TOpenItemsProps = {
	readonly items: ReadonlyArray<TWorkbenchItem>;
	readonly selectable: boolean;
	readonly chosen: ReadonlyArray<string>;
	readonly onToggle: (id: string) => void;
	readonly lineAmount: number | null;
	readonly onMatch: () => void;
	readonly pending: boolean;
};

type TOpenItemRowProps = {
	readonly item: TWorkbenchItem;
	readonly selectable: boolean;
	readonly checked: boolean;
	readonly onToggle: (id: string) => void;
};

const ROW = "flex items-start gap-3 px-4 py-2.5";

const OpenItemRow: FC<TOpenItemRowProps> = (props): ReactElement => {
	const body = (
		<div className="flex min-w-0 flex-1 items-start justify-between gap-3">
			<ItemSummary item={props.item} />
			<ItemAmount item={props.item} />
		</div>
	);
	return props.selectable ? (
		<label className={cn(ROW, "cursor-pointer hover:bg-paper", props.checked && "bg-navy-soft")}>
			<input
				type="checkbox"
				className="mt-1 size-4 accent-ink"
				checked={props.checked}
				onChange={(): void => props.onToggle(props.item.id)}
			/>
			{body}
		</label>
	) : (
		<div className={ROW}>{body}</div>
	);
};

export const OpenItems: FC<TOpenItemsProps> = (props): ReactElement => {
	const selected = A.filter(props.items, (item: TWorkbenchItem): boolean =>
		A.includes(props.chosen, item.id),
	);
	const total = sumBy(selected, (item: TWorkbenchItem): number => item.expectedAmount);
	return (
		<Card title={WORKBENCH_MESSAGE.OPEN_ITEMS_TITLE} subtitle={WORKBENCH_MESSAGE.OPEN_ITEMS_SUBTITLE} flush>
			{A.isEmpty(props.items) ? (
				<EmptyState description={WORKBENCH_MESSAGE.NO_OPEN_ITEMS} />
			) : (
				<ul className="max-h-80 divide-y divide-line overflow-y-auto">
					{A.map(
						props.items,
						(item: TWorkbenchItem): ReactElement => (
							<li key={item.id}>
								<OpenItemRow
									item={item}
									selectable={props.selectable}
									checked={A.includes(props.chosen, item.id)}
									onToggle={props.onToggle}
								/>
							</li>
						),
					)}
				</ul>
			)}
			{props.selectable && !A.isEmpty(selected) ? (
				<div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-4 py-3">
					<div className="text-sm text-ink-muted">
						{WORKBENCH_MESSAGE.SELECTED_TOTAL} <Amount value={total} className="font-semibold text-ink" />
						{props.lineAmount === null ? null : (
							<span className="ml-2">
								{WORKBENCH_MESSAGE.DIFFERENCE} <Amount value={props.lineAmount - total} signed />
							</span>
						)}
					</div>
					<Button
						variant={BUTTON_VARIANT.PRIMARY}
						icon={<Link2 aria-hidden size={16} />}
						disabled={props.pending}
						onClick={props.onMatch}
					>
						{WORKBENCH_MESSAGE.MATCH_BY_HAND}
					</Button>
				</div>
			) : null}
		</Card>
	);
};
