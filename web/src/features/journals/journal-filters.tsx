import type { TAccountBalanceWire, TJournalKind } from "@lr/contracts";
import { A, D } from "@mobily/ts-belt";
import { Search } from "lucide-react";
import type { FC, ReactElement } from "react";
import { PARAM } from "../../app/routes";
import { FieldLabel, Input, Select } from "../../components/ui/fields";
import { JOURNALS_MESSAGE } from "../../messages/journals/message";
import { JOURNAL_KIND_LABEL } from "../../messages/labels/message";
import type { TJournalFilter } from "./use-journals";

export type TJournalFiltersProps = {
	readonly filter: TJournalFilter;
	readonly accounts: ReadonlyArray<TAccountBalanceWire>;
	readonly onChange: (key: string, value: string) => void;
};

export const JournalFilters: FC<TJournalFiltersProps> = (props): ReactElement => (
	<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.4fr)_repeat(2,minmax(0,1fr))_repeat(2,minmax(0,0.7fr))]">
		<FieldLabel text={JOURNALS_MESSAGE.SEARCH}>
			<div className="relative">
				<Search
					aria-hidden
					size={16}
					className="pointer-events-none absolute top-2.5 left-2.5 text-ink-subtle"
				/>
				<Input
					type="search"
					value={props.filter.q}
					onChange={(event): void => props.onChange(PARAM.QUERY, event.target.value)}
					className="w-full pl-8"
				/>
			</div>
		</FieldLabel>
		<FieldLabel text={JOURNALS_MESSAGE.COL_KIND}>
			<Select
				value={props.filter.kind}
				onChange={(event): void => props.onChange(PARAM.KIND, event.target.value)}
			>
				<option value="">{JOURNALS_MESSAGE.ALL_KINDS}</option>
				{A.map(
					D.toPairs(JOURNAL_KIND_LABEL),
					([kind, label]: readonly [string, string]): ReactElement => (
						<option key={kind} value={kind as TJournalKind}>
							{label}
						</option>
					),
				)}
			</Select>
		</FieldLabel>
		<FieldLabel text={JOURNALS_MESSAGE.COL_ACCOUNT_MOVE}>
			<Select
				value={props.filter.account}
				onChange={(event): void => props.onChange(PARAM.ACCOUNT, event.target.value)}
			>
				<option value="">{JOURNALS_MESSAGE.ALL_ACCOUNTS}</option>
				{A.map(
					props.accounts,
					(account: TAccountBalanceWire): ReactElement => (
						<option key={account.code} value={account.code}>
							{JOURNALS_MESSAGE.SOURCE_LABEL(account.code, account.name)}
						</option>
					),
				)}
			</Select>
		</FieldLabel>
		<FieldLabel text={JOURNALS_MESSAGE.FROM}>
			<Input
				type="date"
				value={props.filter.from}
				onChange={(event): void => props.onChange(PARAM.FROM, event.target.value)}
			/>
		</FieldLabel>
		<FieldLabel text={JOURNALS_MESSAGE.TO}>
			<Input
				type="date"
				value={props.filter.to}
				onChange={(event): void => props.onChange(PARAM.TO, event.target.value)}
			/>
		</FieldLabel>
	</div>
);
