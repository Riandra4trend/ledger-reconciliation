import type { TWorkbenchGroup, TWorkbenchLine } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { Amount } from "../../components/ui/amount";
import { EmptyState } from "../../components/ui/states";
import { StateIcon, StatusBadge } from "../../components/ui/status-badge";
import { Table, Td, Th, Tr } from "../../components/ui/table";
import { formatShortDate } from "../../lib/format";
import { TIER_LABEL } from "../../messages/labels/message";
import { WORKBENCH_MESSAGE } from "../../messages/workbench/message";

export type TStatementLinesProps = {
	readonly lines: ReadonlyArray<TWorkbenchLine>;
	readonly groups: ReadonlyArray<TWorkbenchGroup>;
	readonly selectedId: string | null;
	readonly onSelect: (id: string) => void;
};

const tierOf = (groups: ReadonlyArray<TWorkbenchGroup>, line: TWorkbenchLine): string | null => {
	const group = A.find(groups, (candidate: TWorkbenchGroup): boolean => candidate.id === line.groupId);
	return group === undefined || group === null ? null : TIER_LABEL[group.tier];
};

export const StatementLines: FC<TStatementLinesProps> = (props): ReactElement =>
	A.isEmpty(props.lines) ? (
		<EmptyState title={WORKBENCH_MESSAGE.NO_LINES_TITLE} description={WORKBENCH_MESSAGE.NO_LINES} />
	) : (
		<div className="max-h-[38rem] overflow-y-auto">
			<Table>
				<thead>
					<tr>
						<Th className="w-20">{WORKBENCH_MESSAGE.COL_DATE}</Th>
						<Th>{WORKBENCH_MESSAGE.COL_DESCRIPTION}</Th>
						<Th numeric>{WORKBENCH_MESSAGE.COL_AMOUNT}</Th>
						<Th className="hidden w-40 sm:table-cell">{WORKBENCH_MESSAGE.COL_STATE}</Th>
					</tr>
				</thead>
				<tbody>
					{A.map(props.lines, (line: TWorkbenchLine): ReactElement => {
						const tier = tierOf(props.groups, line);
						return (
							<Tr
								key={line.id}
								interactive
								selected={line.id === props.selectedId}
								onClick={(): void => props.onSelect(line.id)}
								aria-selected={line.id === props.selectedId}
							>
								<Td className="text-ink-muted">
									<span className="flex items-center gap-1.5 whitespace-nowrap">
										<span className="sm:hidden">
											<StateIcon state={line.state} />
										</span>
										{formatShortDate(line.bookedOn)}
									</span>
								</Td>
								<Td>
									<span className="ref block leading-snug">{line.description}</span>
									{tier === null ? null : <span className="text-label text-ink-subtle">{tier}</span>}
								</Td>
								<Td numeric>
									<Amount value={line.amount} className="font-medium" />
								</Td>
								<Td className="hidden sm:table-cell">
									<StatusBadge state={line.state} />
								</Td>
							</Tr>
						);
					})}
				</tbody>
			</Table>
		</div>
	);
