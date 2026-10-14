import { EXCEPTION_STATUS, LINE_STATE, type TExceptionWire } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { UserRound } from "lucide-react";
import type { FC, ReactElement } from "react";
import { Amount } from "../../components/ui/amount";
import { EmptyState } from "../../components/ui/states";
import { StateIcon } from "../../components/ui/status-badge";
import { cn } from "../../lib/cn";
import { EXCEPTIONS_MESSAGE } from "../../messages/exceptions/message";
import { EXCEPTION_KIND_LABEL, SUBJECT_LABEL } from "../../messages/labels/message";

export type TExceptionListProps = {
	readonly rows: ReadonlyArray<TExceptionWire>;
	readonly selectedId: number | null;
	readonly onSelect: (id: number) => void;
};

export const ExceptionList: FC<TExceptionListProps> = (props): ReactElement =>
	A.isEmpty(props.rows) ? (
		<EmptyState title={EXCEPTIONS_MESSAGE.EMPTY_TITLE} description={EXCEPTIONS_MESSAGE.EMPTY} />
	) : (
		<ul className="max-h-[42rem] divide-y divide-line overflow-y-auto">
			{A.map(
				props.rows,
				(row: TExceptionWire): ReactElement => (
					<li key={row.id}>
						<button
							type="button"
							onClick={(): void => props.onSelect(row.id)}
							aria-current={row.id === props.selectedId}
							className={cn(
								"flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-paper",
								row.id === props.selectedId && "bg-navy-soft hover:bg-navy-soft",
							)}
						>
							<span className="mt-0.5">
								<StateIcon
									state={row.status === EXCEPTION_STATUS.RESOLVED ? LINE_STATE.MATCHED : LINE_STATE.EXCEPTION}
								/>
							</span>
							<span className="min-w-0 flex-1">
								<span className="flex flex-wrap items-baseline justify-between gap-x-3">
									<span className="text-sm font-semibold text-ink">{EXCEPTION_KIND_LABEL[row.kind]}</span>
									<Amount value={row.amount} className="text-sm font-medium" />
								</span>
								<span className="mt-0.5 block text-label text-ink-muted">
									{SUBJECT_LABEL[row.subjectType]}
									{row.reference === null ? null : (
										<span className="ref ml-1.5 text-ink">{row.reference}</span>
									)}
								</span>
								<span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-label text-ink-muted">
									<span>{EXCEPTIONS_MESSAGE.AGE(row.ageDays)}</span>
									<span className="inline-flex items-center gap-1">
										<UserRound aria-hidden size={12} />
										{row.assignee ?? EXCEPTIONS_MESSAGE.UNASSIGNED}
									</span>
								</span>
							</span>
						</button>
					</li>
				),
			)}
		</ul>
	);
