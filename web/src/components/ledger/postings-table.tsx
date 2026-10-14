import { sumBy } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import type { FC, ReactElement } from "react";
import { Link } from "react-router";
import { accountJournalsLink } from "../../app/routes";
import { COMMON_MESSAGE } from "../../messages/common/message";
import { Amount } from "../ui/amount";
import { Table, Td, Th } from "../ui/table";

export type TPostingLine = {
	readonly accountCode: string;
	readonly accountName: string;
	readonly amount: number;
	readonly memo?: string | null;
};

export type TPostingsTableProps = {
	readonly postings: ReadonlyArray<TPostingLine>;
	readonly linkAccounts?: boolean;
};

const debitOf = (amount: number): number | null => (amount > 0 ? amount : null);
const creditOf = (amount: number): number | null => (amount < 0 ? -amount : null);

export const PostingsTable: FC<TPostingsTableProps> = (props): ReactElement => (
	<div className="overflow-x-auto rounded-md border border-line">
		<Table>
			<thead>
				<tr>
					<Th>{COMMON_MESSAGE.ACCOUNT}</Th>
					<Th numeric>{COMMON_MESSAGE.DEBIT}</Th>
					<Th numeric>{COMMON_MESSAGE.CREDIT}</Th>
				</tr>
			</thead>
			<tbody>
				{A.mapWithIndex(
					props.postings,
					(index: number, posting: TPostingLine): ReactElement => (
						<tr key={`${posting.accountCode}-${index}`}>
							<Td>
								{props.linkAccounts === true ? (
									<Link to={accountJournalsLink(posting.accountCode)} className="hover:underline">
										<span className="ref text-ink-muted">{posting.accountCode}</span> {posting.accountName}
									</Link>
								) : (
									<span>
										<span className="ref text-ink-muted">{posting.accountCode}</span> {posting.accountName}
									</span>
								)}
							</Td>
							<Td numeric>
								{debitOf(posting.amount) === null ? null : <Amount value={debitOf(posting.amount)} />}
							</Td>
							<Td numeric>
								{creditOf(posting.amount) === null ? null : <Amount value={creditOf(posting.amount)} />}
							</Td>
						</tr>
					),
				)}
				<tr className="bg-paper font-semibold">
					<Td>{COMMON_MESSAGE.TOTAL}</Td>
					<Td numeric>
						<Amount
							value={sumBy(props.postings, (posting: TPostingLine): number => debitOf(posting.amount) ?? 0)}
						/>
					</Td>
					<Td numeric>
						<Amount
							value={sumBy(props.postings, (posting: TPostingLine): number => creditOf(posting.amount) ?? 0)}
						/>
					</Td>
				</tr>
			</tbody>
		</Table>
	</div>
);
