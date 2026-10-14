import {
	EXCEPTION_STATUS,
	journalNumber,
	LINE_STATE,
	type TExceptionWire,
	type TTeamMember,
} from "@lr/contracts";
import { ArrowUpRight } from "lucide-react";
import type { FC, ReactElement, ReactNode } from "react";
import { Link } from "react-router";
import { journalLink } from "../../app/routes";
import { Amount } from "../../components/ui/amount";
import { Card } from "../../components/ui/card";
import { EmptyState } from "../../components/ui/states";
import { StatusBadge } from "../../components/ui/status-badge";
import { formatDate, formatDateTime } from "../../lib/format";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { EXCEPTIONS_MESSAGE } from "../../messages/exceptions/message";
import {
	EXCEPTION_KIND_LABEL,
	EXCEPTION_STATUS_LABEL,
	PROVIDER_LABEL,
	RESOLUTION_LABEL,
	SUBJECT_LABEL,
} from "../../messages/labels/message";
import { AssignForm } from "./assign-form";
import { exceptionNarrative } from "./narrative";
import { ResolutionForm } from "./resolution-form";

export type TExceptionDetailProps = {
	readonly exception: TExceptionWire | null;
	readonly team: ReadonlyArray<TTeamMember>;
};

type TFactProps = {
	readonly label: string;
	readonly children: ReactNode;
};

const Fact: FC<TFactProps> = (props): ReactElement => (
	<div>
		<dt className="text-label text-ink-muted">{props.label}</dt>
		<dd className="mt-0.5 text-sm text-ink">{props.children}</dd>
	</div>
);

type TResolvedProps = {
	readonly exception: TExceptionWire;
};

const Resolved: FC<TResolvedProps> = (props): ReactElement => (
	<div className="space-y-2 rounded-md bg-mint-soft px-3 py-3 text-sm">
		<p className="font-medium text-ink">
			{EXCEPTIONS_MESSAGE.RESOLVED_WITH}{" "}
			{props.exception.resolutionAction === null
				? COMMON_MESSAGE.NONE
				: RESOLUTION_LABEL[props.exception.resolutionAction]}
		</p>
		<p className="text-ink-muted">
			{EXCEPTIONS_MESSAGE.RESOLVED_BY(
				props.exception.resolvedBy ?? COMMON_MESSAGE.NONE,
				props.exception.resolvedAt === null
					? COMMON_MESSAGE.NONE
					: formatDateTime(props.exception.resolvedAt),
			)}
		</p>
		{props.exception.resolutionNote === null ? null : (
			<p className="text-ink">{props.exception.resolutionNote}</p>
		)}
		{props.exception.resolutionJournalId === null ? null : (
			<Link
				to={journalLink(props.exception.resolutionJournalId)}
				className="inline-flex items-center gap-1 font-medium text-ink underline underline-offset-4"
			>
				{EXCEPTIONS_MESSAGE.VIEW_JOURNAL}{" "}
				<span className="ref">{journalNumber(props.exception.resolutionJournalId)}</span>
				<ArrowUpRight aria-hidden size={14} />
			</Link>
		)}
	</div>
);

export const ExceptionDetail: FC<TExceptionDetailProps> = (props): ReactElement => {
	const exception = props.exception;
	if (exception === null) {
		return (
			<Card>
				<EmptyState
					title={EXCEPTIONS_MESSAGE.DETAIL_EMPTY_TITLE}
					description={EXCEPTIONS_MESSAGE.DETAIL_EMPTY}
				/>
			</Card>
		);
	}
	const resolved = exception.status === EXCEPTION_STATUS.RESOLVED;
	return (
		<Card
			title={EXCEPTION_KIND_LABEL[exception.kind]}
			subtitle={SUBJECT_LABEL[exception.subjectType]}
			actions={
				<StatusBadge
					state={resolved ? LINE_STATE.MATCHED : LINE_STATE.EXCEPTION}
					label={EXCEPTION_STATUS_LABEL[exception.status]}
				/>
			}
		>
			<div className="space-y-4">
				<div className="flex flex-wrap items-start justify-between gap-3">
					<p className="max-w-xl text-sm text-ink">{exceptionNarrative(exception)}</p>
					<Amount value={exception.amount} className="text-lg font-semibold" />
				</div>
				<dl className="grid grid-cols-2 gap-3 rounded-md bg-paper px-3 py-3 sm:grid-cols-3">
					<Fact label={EXCEPTIONS_MESSAGE.FACTS_PROVIDER}>
						{exception.provider === null ? COMMON_MESSAGE.NONE : PROVIDER_LABEL[exception.provider]}
					</Fact>
					<Fact label={EXCEPTIONS_MESSAGE.FACTS_REFERENCE}>
						<span className="ref">{exception.reference ?? COMMON_MESSAGE.NONE}</span>
					</Fact>
					<Fact label={EXCEPTIONS_MESSAGE.FACTS_DUE}>{formatDate(exception.ageBasisOn)}</Fact>
					<Fact label={EXCEPTIONS_MESSAGE.FACTS_DETECTED}>{formatDateTime(exception.detectedAt)}</Fact>
					<Fact label={EXCEPTIONS_MESSAGE.FACTS_ASSIGNEE}>
						{exception.assignee ?? EXCEPTIONS_MESSAGE.UNASSIGNED}
					</Fact>
					<Fact label={EXCEPTIONS_MESSAGE.FACTS_AGE}>{EXCEPTIONS_MESSAGE.AGE(exception.ageDays)}</Fact>
				</dl>
				{resolved ? <Resolved exception={exception} /> : null}
				{resolved ? null : (
					<AssignForm key={`assign-${exception.id}`} exception={exception} team={props.team} />
				)}
				{resolved ? null : <ResolutionForm key={`resolve-${exception.id}`} exception={exception} />}
			</div>
		</Card>
	);
};
