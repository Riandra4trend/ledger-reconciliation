import { JOURNAL_KIND, journalNumber, type TJournalWire } from "@lr/contracts";
import { ArrowUpRight, CircleCheck, Undo2 } from "lucide-react";
import { type FC, type ReactElement, type ReactNode, useState } from "react";
import { Link } from "react-router";
import { journalLink } from "../../app/routes";
import { PostingsTable } from "../../components/ledger/postings-table";
import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { FieldLabel, Input } from "../../components/ui/fields";
import { EmptyState, InlineError } from "../../components/ui/states";
import { formatDateTime } from "../../lib/format";
import { JOURNALS_MESSAGE } from "../../messages/journals/message";
import { JOURNAL_KIND_LABEL } from "../../messages/labels/message";
import { sourceLink } from "./source-link";
import { useReverseJournal } from "./use-journals";

export type TJournalDetailProps = {
	readonly journal: TJournalWire | null;
};

type TRowProps = {
	readonly label: string;
	readonly children: ReactNode;
};

const Row: FC<TRowProps> = (props): ReactElement => (
	<div className="grid grid-cols-[8rem_minmax(0,1fr)] gap-2 py-1.5">
		<dt className="text-ink-muted">{props.label}</dt>
		<dd className="min-w-0 text-ink">{props.children}</dd>
	</div>
);

type TJournalLinkProps = {
	readonly id: number;
};

const JournalLink: FC<TJournalLinkProps> = (props): ReactElement => (
	<Link
		to={journalLink(props.id)}
		className="ref inline-flex items-center gap-1 underline underline-offset-4"
	>
		{journalNumber(props.id)}
		<ArrowUpRight aria-hidden size={13} />
	</Link>
);

export const JournalDetail: FC<TJournalDetailProps> = (props): ReactElement => {
	const [reason, setReason] = useState("");
	const reverse = useReverseJournal();
	const journal = props.journal;
	if (journal === null) {
		return (
			<Card>
				<EmptyState title={JOURNALS_MESSAGE.DETAIL_EMPTY_TITLE} description={JOURNALS_MESSAGE.DETAIL_EMPTY} />
			</Card>
		);
	}
	const source = sourceLink(journal);
	const reversible = journal.kind !== JOURNAL_KIND.REVERSAL && journal.reversedByJournalId === null;
	return (
		<Card title={journal.number} subtitle={JOURNAL_KIND_LABEL[journal.kind]}>
			<div className="space-y-4">
				<p className="text-sm text-ink">{journal.description}</p>
				<dl className="divide-y divide-line text-sm">
					<Row label={JOURNALS_MESSAGE.EFFECTIVE}>{formatDateTime(journal.effectiveAt)}</Row>
					<Row label={JOURNALS_MESSAGE.RECORDED}>{formatDateTime(journal.recordedAt)}</Row>
					{source === null ? null : (
						<Row label={JOURNALS_MESSAGE.SOURCE}>
							{source.label}{" "}
							{source.to === null ? (
								<span className="ref">{source.reference}</span>
							) : (
								<Link to={source.to} className="ref underline underline-offset-4">
									{source.reference}
								</Link>
							)}
						</Row>
					)}
					<Row label={JOURNALS_MESSAGE.IDEMPOTENCY}>
						<span className="ref break-all text-ink-muted">{journal.idempotencyKey}</span>
					</Row>
					{journal.reversesJournalId === null ? null : (
						<Row label={JOURNALS_MESSAGE.REVERSES}>
							<JournalLink id={journal.reversesJournalId} />
						</Row>
					)}
					{journal.reversedByJournalId === null ? null : (
						<Row label={JOURNALS_MESSAGE.REVERSED_BY}>
							<JournalLink id={journal.reversedByJournalId} />
						</Row>
					)}
				</dl>
				<div>
					<div className="mb-1.5 flex items-center justify-between">
						<h3 className="text-label font-semibold tracking-wide text-ink-muted uppercase">
							{JOURNALS_MESSAGE.POSTINGS}
						</h3>
						<span className="inline-flex items-center gap-1 text-label text-ink-muted">
							<CircleCheck aria-hidden size={13} className="text-mint" />
							{JOURNALS_MESSAGE.BALANCED}
						</span>
					</div>
					<PostingsTable postings={journal.postings} linkAccounts />
				</div>
				{reversible ? (
					<div className="space-y-2 border-t border-line pt-3">
						<p className="text-sm font-semibold text-ink">{JOURNALS_MESSAGE.REVERSE_TITLE}</p>
						<p className="text-xs text-ink-muted">{JOURNALS_MESSAGE.REVERSE_HINT}</p>
						<div className="flex flex-wrap items-end gap-2">
							<FieldLabel text={JOURNALS_MESSAGE.REVERSE_REASON} className="min-w-56 flex-1">
								<Input
									value={reason}
									placeholder={JOURNALS_MESSAGE.REVERSE_PLACEHOLDER}
									onChange={(event): void => setReason(event.target.value)}
								/>
							</FieldLabel>
							<Button
								icon={<Undo2 aria-hidden size={16} />}
								disabled={reason.trim().length < 3 || reverse.isPending}
								onClick={(): void => reverse.mutate({ id: journal.id, reason: reason.trim() })}
							>
								{JOURNALS_MESSAGE.REVERSE}
							</Button>
						</div>
						{reverse.error === null ? null : <InlineError error={reverse.error} />}
					</div>
				) : null}
			</div>
		</Card>
	);
};
