import { MATCH_STATUS, type TReason, type TWorkbenchGroup, type TWorkbenchItem } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { Check } from "lucide-react";
import type { FC, ReactElement } from "react";
import { Amount } from "../../components/ui/amount";
import { ConfidenceMeter } from "../../components/ui/confidence-meter";
import { cn } from "../../lib/cn";
import { TIER_LABEL } from "../../messages/labels/message";
import { WORKBENCH_MESSAGE } from "../../messages/workbench/message";
import { ItemAmount, ItemSummary } from "./item-row";
import { reasonText } from "./reasons";

export type TMatchDetailsProps = {
	readonly group: TWorkbenchGroup;
	readonly items: ReadonlyArray<TWorkbenchItem>;
	readonly alternatives: ReadonlyArray<ReadonlyArray<TWorkbenchItem>>;
};

const ITEM_PREVIEW = 6;

type TItemListProps = {
	readonly items: ReadonlyArray<TWorkbenchItem>;
};

const ItemList: FC<TItemListProps> = (props): ReactElement => (
	<ul className="divide-y divide-line rounded-md border border-line">
		{A.map(
			A.take(props.items, ITEM_PREVIEW),
			(item: TWorkbenchItem): ReactElement => (
				<li key={item.id} className="flex items-start justify-between gap-3 px-3 py-2">
					<ItemSummary item={item} />
					<ItemAmount item={item} />
				</li>
			),
		)}
		{A.length(props.items) > ITEM_PREVIEW ? (
			<li className="px-3 py-2 text-label text-ink-muted">
				{WORKBENCH_MESSAGE.MORE_ITEMS(A.length(props.items) - ITEM_PREVIEW)}
			</li>
		) : null}
	</ul>
);

export const MatchDetails: FC<TMatchDetailsProps> = (props): ReactElement => (
	<div className="space-y-4">
		<dl className="grid grid-cols-2 gap-3">
			<div>
				<dt className="text-label text-ink-muted">{WORKBENCH_MESSAGE.TIER}</dt>
				<dd className="mt-0.5 text-sm font-semibold text-ink">{TIER_LABEL[props.group.tier]}</dd>
			</div>
			<div>
				<dt className="text-label text-ink-muted">{WORKBENCH_MESSAGE.CONFIDENCE}</dt>
				<dd className="mt-1">
					<ConfidenceMeter perMille={props.group.confidence} label={WORKBENCH_MESSAGE.CONFIDENCE} />
				</dd>
			</div>
		</dl>
		<div>
			<h3 className="text-label font-semibold tracking-wide text-ink-muted uppercase">
				{WORKBENCH_MESSAGE.REASONS}
			</h3>
			<ul className="mt-2 space-y-1.5">
				{A.mapWithIndex(
					props.group.reasons,
					(index: number, reason: TReason): ReactElement => (
						<li key={`${reason.code}-${index}`} className="flex gap-2 text-sm text-ink">
							<Check aria-hidden size={16} className="mt-0.5 shrink-0 text-ink-subtle" />
							<span>{reasonText(reason)}</span>
						</li>
					),
				)}
			</ul>
		</div>
		<div>
			<h3 className="text-label font-semibold tracking-wide text-ink-muted uppercase">
				{WORKBENCH_MESSAGE.ITEMS}
			</h3>
			<div className="mt-2">
				<ItemList items={props.items} />
			</div>
		</div>
		<dl className="space-y-1 rounded-md bg-paper px-3 py-2 text-sm">
			<div className="flex justify-between gap-3">
				<dt className="text-ink-muted">{WORKBENCH_MESSAGE.STATEMENT_AMOUNT}</dt>
				<dd>
					<Amount value={props.group.statementAmount} />
				</dd>
			</div>
			<div className="flex justify-between gap-3">
				<dt className="text-ink-muted">{WORKBENCH_MESSAGE.EXPECTED_AMOUNT}</dt>
				<dd>
					<Amount value={props.group.itemsAmount} />
				</dd>
			</div>
			<div className="flex justify-between gap-3 border-t border-line pt-1">
				<dt className="font-medium text-ink">{WORKBENCH_MESSAGE.DIFFERENCE}</dt>
				<dd
					className={cn(
						props.group.difference !== 0 && props.group.status !== MATCH_STATUS.CONFIRMED && "text-red",
					)}
				>
					<Amount value={props.group.difference} signed strong />
				</dd>
			</div>
		</dl>
		{A.isEmpty(props.alternatives) ? null : (
			<div>
				<h3 className="text-label font-semibold tracking-wide text-ink-muted uppercase">
					{WORKBENCH_MESSAGE.ALTERNATIVES}
				</h3>
				{A.mapWithIndex(
					props.alternatives,
					(index: number, items: ReadonlyArray<TWorkbenchItem>): ReactElement => (
						<div key={index} className="mt-2">
							<p className="mb-1 text-label text-ink-muted">
								{WORKBENCH_MESSAGE.ALTERNATIVE(index + 2, A.length(items))}
							</p>
							<ItemList items={items} />
						</div>
					),
				)}
			</div>
		)}
	</div>
);
