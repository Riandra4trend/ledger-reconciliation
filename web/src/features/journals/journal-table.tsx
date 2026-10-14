import { type TJournalSummaryWire, type TPage, toWibDate } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { FC, ReactElement } from "react";
import { Amount } from "../../components/ui/amount";
import { BUTTON_SIZE, BUTTON_VARIANT, Button } from "../../components/ui/button";
import { EmptyState } from "../../components/ui/states";
import { Table, Td, Th, Tr } from "../../components/ui/table";
import { formatShortDate } from "../../lib/format";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { JOURNALS_MESSAGE } from "../../messages/journals/message";
import { JOURNAL_KIND_LABEL } from "../../messages/labels/message";
import { JOURNAL_PAGE_SIZE } from "./use-journals";

export type TJournalTableProps = {
	readonly page: TPage<TJournalSummaryWire>;
	readonly pageIndex: number;
	readonly accountFilter: boolean;
	readonly selectedId: number | null;
	readonly onSelect: (id: number) => void;
	readonly onPage: (next: number) => void;
};

export const JournalTable: FC<TJournalTableProps> = (props): ReactElement => {
	const from = props.page.total === 0 ? 0 : props.pageIndex * JOURNAL_PAGE_SIZE + 1;
	const to = Math.min(props.page.total, (props.pageIndex + 1) * JOURNAL_PAGE_SIZE);
	return A.isEmpty(props.page.items) ? (
		<EmptyState description={JOURNALS_MESSAGE.EMPTY} />
	) : (
		<div>
			<div className="overflow-x-auto">
				<Table>
					<thead>
						<tr>
							<Th>{JOURNALS_MESSAGE.COL_NUMBER}</Th>
							<Th>{JOURNALS_MESSAGE.COL_DATE}</Th>
							<Th className="hidden md:table-cell">{JOURNALS_MESSAGE.COL_KIND}</Th>
							<Th className="hidden lg:table-cell">{JOURNALS_MESSAGE.COL_DESCRIPTION}</Th>
							<Th numeric>
								{props.accountFilter ? JOURNALS_MESSAGE.COL_ACCOUNT_MOVE : JOURNALS_MESSAGE.COL_AMOUNT}
							</Th>
						</tr>
					</thead>
					<tbody>
						{A.map(
							props.page.items,
							(journal: TJournalSummaryWire): ReactElement => (
								<Tr
									key={journal.id}
									interactive
									selected={journal.id === props.selectedId}
									onClick={(): void => props.onSelect(journal.id)}
								>
									<Td className="whitespace-nowrap">
										<span className="ref font-medium">{journal.number}</span>
									</Td>
									<Td className="whitespace-nowrap text-ink-muted">
										{formatShortDate(toWibDate(new Date(journal.effectiveAt)))}
									</Td>
									<Td className="hidden whitespace-nowrap md:table-cell">
										{JOURNAL_KIND_LABEL[journal.kind]}
									</Td>
									<Td className="hidden w-full max-w-0 truncate text-ink-muted lg:table-cell">
										{journal.description}
									</Td>
									<Td numeric>
										<Amount
											value={props.accountFilter ? journal.accountAmount : journal.total}
											signed={props.accountFilter}
										/>
									</Td>
								</Tr>
							),
						)}
					</tbody>
				</Table>
			</div>
			<div className="flex items-center justify-between gap-3 px-4 py-3 text-sm text-ink-muted">
				<span>{COMMON_MESSAGE.PAGE_OF(from, to, props.page.total)}</span>
				<div className="flex gap-2">
					<Button
						size={BUTTON_SIZE.SM}
						variant={BUTTON_VARIANT.SECONDARY}
						aria-label={COMMON_MESSAGE.PREVIOUS}
						disabled={props.pageIndex === 0}
						onClick={(): void => props.onPage(props.pageIndex - 1)}
						icon={<ChevronLeft aria-hidden size={16} />}
					/>
					<Button
						size={BUTTON_SIZE.SM}
						variant={BUTTON_VARIANT.SECONDARY}
						aria-label={COMMON_MESSAGE.NEXT}
						disabled={to >= props.page.total}
						onClick={(): void => props.onPage(props.pageIndex + 1)}
						icon={<ChevronRight aria-hidden size={16} />}
					/>
				</div>
			</div>
		</div>
	);
};
