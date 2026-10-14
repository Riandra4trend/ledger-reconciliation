import {
	exceptionNumber,
	journalNumber,
	SOURCE_TYPE,
	type TJournalWire,
	type TSourceType,
	withQuery,
} from "@lr/contracts";
import { A, G } from "@mobily/ts-belt";
import { match } from "ts-pattern";
import { exceptionLink, journalLink, PARAM, ROUTE, workbenchLineLink } from "../../app/routes";
import { SOURCE_LABEL } from "../../messages/labels/sources";

export type TSourceLink = {
	readonly label: string;
	readonly reference: string;
	readonly to: string | null;
};

const LINE_IDS = "lineIds";
const ORDER_REF = "orderRef";

const orderOf = (journal: TJournalWire): string => String(journal.metadata[ORDER_REF] ?? "");
const firstLine = (journal: TJournalWire): string | null => {
	const lines = journal.metadata[LINE_IDS];
	return G.isArray(lines) ? (A.head(lines as ReadonlyArray<string>) ?? null) : null;
};

export const sourceLink = (journal: TJournalWire): TSourceLink | null => {
	const source = journal.source;
	if (source === null) {
		return null;
	}
	const label = SOURCE_LABEL[source.type];
	return match<TSourceType, TSourceLink>(source.type)
		.with(
			SOURCE_TYPE.EXCEPTION,
			(): TSourceLink => ({
				label,
				reference: exceptionNumber(Number(source.id)),
				to: exceptionLink(Number(source.id)),
			}),
		)
		.with(SOURCE_TYPE.MATCH_GROUP, (): TSourceLink => {
			const line = firstLine(journal);
			return { label, reference: source.id, to: line === null ? null : workbenchLineLink(line) };
		})
		.with(
			SOURCE_TYPE.PAYMENT_CAPTURE,
			SOURCE_TYPE.PAYMENT_REFUND,
			(): TSourceLink => ({
				label,
				reference: orderOf(journal),
				to: withQuery(ROUTE.PAYMENTS, { [PARAM.QUERY]: orderOf(journal) }),
			}),
		)
		.with(
			SOURCE_TYPE.SETTLEMENT_BATCH,
			(): TSourceLink => ({ label, reference: source.id, to: ROUTE.IMPORTS }),
		)
		.with(
			SOURCE_TYPE.JOURNAL,
			(): TSourceLink => ({
				label,
				reference: journalNumber(Number(source.id)),
				to: journalLink(Number(source.id)),
			}),
		)
		.with(SOURCE_TYPE.OPENING, (): TSourceLink => ({ label, reference: source.id, to: null }))
		.exhaustive();
};
