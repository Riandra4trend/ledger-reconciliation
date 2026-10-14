import { journalNumber, LINE_STATE, MATCH_STATUS } from "@lr/contracts";
import { ArrowUpRight, Check, X } from "lucide-react";
import type { FC, ReactElement } from "react";
import { Link } from "react-router";
import { exceptionLink, journalLink } from "../../app/routes";
import { Amount } from "../../components/ui/amount";
import { BUTTON_VARIANT, Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { EmptyState, InlineError } from "../../components/ui/states";
import { StatusBadge } from "../../components/ui/status-badge";
import { formatDate } from "../../lib/format";
import { WORKBENCH_MESSAGE } from "../../messages/workbench/message";
import { MatchDetails } from "./match-details";
import type { TSelection } from "./use-workbench-view";

export type TMatchPanelProps = {
	readonly selection: TSelection;
	readonly onConfirm: (groupId: number) => void;
	readonly onReject: (groupId: number) => void;
	readonly pending: boolean;
	readonly error: unknown;
};

const LINK =
	"inline-flex items-center gap-1 text-sm font-medium text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";

export const MatchPanel: FC<TMatchPanelProps> = (props): ReactElement => {
	const line = props.selection.line;
	const group = props.selection.group;
	if (line === null) {
		return (
			<Card title={WORKBENCH_MESSAGE.PANEL_TITLE}>
				<EmptyState title={WORKBENCH_MESSAGE.PANEL_EMPTY_TITLE} description={WORKBENCH_MESSAGE.PANEL_EMPTY} />
			</Card>
		);
	}
	return (
		<Card title={WORKBENCH_MESSAGE.PANEL_TITLE} actions={<StatusBadge state={line.state} />}>
			<div className="space-y-4">
				<div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
					<div className="min-w-0">
						<p className="ref leading-snug">{line.description}</p>
						<p className="mt-0.5 text-xs text-ink-muted">{formatDate(line.bookedOn)}</p>
					</div>
					<Amount value={line.amount} className="text-lg font-semibold" />
				</div>
				{group === null ? (
					<p className="text-sm text-ink-muted">{WORKBENCH_MESSAGE.UNMATCHED_HINT}</p>
				) : (
					<MatchDetails
						group={group}
						items={props.selection.items}
						alternatives={props.selection.alternatives}
					/>
				)}
				{line.exception === null ? null : (
					<div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-red-soft px-3 py-2">
						<span className="text-sm text-red">{WORKBENCH_MESSAGE.EXCEPTION_OPEN}</span>
						<Link to={exceptionLink(line.exception.id)} className={LINK}>
							{WORKBENCH_MESSAGE.OPEN_EXCEPTION}
							<ArrowUpRight aria-hidden size={14} />
						</Link>
					</div>
				)}
				{props.error === null ? null : <InlineError error={props.error} />}
				{group !== null && group.status === MATCH_STATUS.SUGGESTED ? (
					<div className="flex flex-wrap gap-2">
						<Button
							variant={BUTTON_VARIANT.PRIMARY}
							icon={<Check aria-hidden size={16} />}
							disabled={props.pending}
							onClick={(): void => props.onConfirm(group.id)}
						>
							{WORKBENCH_MESSAGE.CONFIRM}
						</Button>
						<Button
							icon={<X aria-hidden size={16} />}
							disabled={props.pending}
							onClick={(): void => props.onReject(group.id)}
						>
							{WORKBENCH_MESSAGE.REJECT}
						</Button>
					</div>
				) : null}
				{group !== null && group.journalId !== null && line.state !== LINE_STATE.SUGGESTED ? (
					<p className="flex flex-wrap items-center gap-2 text-sm text-ink-muted">
						<span>{WORKBENCH_MESSAGE.POSTED}</span>
						<Link to={journalLink(group.journalId)} className={LINK}>
							<span className="ref">{journalNumber(group.journalId)}</span>
							<ArrowUpRight aria-hidden size={14} />
						</Link>
					</p>
				) : null}
			</div>
		</Card>
	);
};
