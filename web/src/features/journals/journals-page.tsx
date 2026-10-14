import type { TAccountBalanceWire } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { Landmark } from "lucide-react";
import type { FC, ReactElement } from "react";
import { Amount } from "../../components/ui/amount";
import { Card } from "../../components/ui/card";
import { PageHeader } from "../../components/ui/page-header";
import { ErrorState, LoadingRows } from "../../components/ui/states";
import { useMeta } from "../../hooks/use-meta";
import { formatDateTime } from "../../lib/format";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { JOURNALS_MESSAGE } from "../../messages/journals/message";
import { JournalDetail } from "./journal-detail";
import { JournalFilters } from "./journal-filters";
import { JournalTable } from "./journal-table";
import { useAccounts, useJournal, useJournals } from "./use-journals";
import { useJournalsView } from "./use-journals-view";

export const JournalsPage: FC = (): ReactElement => {
	const view = useJournalsView();
	const meta = useMeta();
	const accounts = useAccounts();
	const page = useJournals(view.filter);
	const firstId = A.head(page.data?.items ?? [])?.id ?? null;
	const journal = useJournal(view.selectedId ?? firstId);
	const account = A.find(
		accounts.data ?? [],
		(row: TAccountBalanceWire): boolean => row.code === view.filter.account,
	);
	return (
		<div className="space-y-5">
			<PageHeader title={JOURNALS_MESSAGE.TITLE} description={JOURNALS_MESSAGE.DESCRIPTION} />
			<JournalFilters filter={view.filter} accounts={accounts.data ?? []} onChange={view.set} />
			{account === undefined || account === null ? null : (
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-4 py-3 shadow-card">
					<span className="inline-flex items-center gap-2 text-sm text-ink-muted">
						<Landmark aria-hidden size={16} className="text-ink-subtle" />
						{JOURNALS_MESSAGE.ACCOUNT_BALANCE(
							account.code,
							account.name,
							meta.data === undefined ? COMMON_MESSAGE.NONE : formatDateTime(meta.data.now),
						)}
					</span>
					<Amount value={account.presented} className="text-lg font-semibold" />
				</div>
			)}
			<div className="grid gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
				<Card
					title={JOURNALS_MESSAGE.LIST_TITLE}
					subtitle={JOURNALS_MESSAGE.LIST_SUBTITLE(page.data?.total ?? 0)}
					flush
				>
					{page.isPending ? <LoadingRows /> : null}
					{page.isError ? <ErrorState error={page.error} onRetry={(): void => void page.refetch()} /> : null}
					{page.data === undefined ? null : (
						<JournalTable
							page={page.data}
							pageIndex={view.filter.page}
							accountFilter={view.filter.account.length > 0}
							selectedId={journal.data?.id ?? null}
							onSelect={view.select}
							onPage={view.page}
						/>
					)}
				</Card>
				{journal.isError ? (
					<Card>
						<ErrorState error={journal.error} />
					</Card>
				) : (
					<JournalDetail journal={journal.data ?? null} />
				)}
			</div>
		</div>
	);
};
