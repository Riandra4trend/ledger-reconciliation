import type { TExceptionWire, TResolutionAction, TResolutionOptionWire } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { CheckCheck } from "lucide-react";
import { type FC, type ReactElement, useState } from "react";
import { PostingsTable } from "../../components/ledger/postings-table";
import { BUTTON_VARIANT, Button } from "../../components/ui/button";
import { FieldLabel, TextArea } from "../../components/ui/fields";
import { InlineError } from "../../components/ui/states";
import { cn } from "../../lib/cn";
import { EXCEPTIONS_MESSAGE } from "../../messages/exceptions/message";
import { RESOLUTION_HINT, RESOLUTION_LABEL } from "../../messages/labels/message";
import { useResolveException } from "./use-exceptions";

export type TResolutionFormProps = {
	readonly exception: TExceptionWire;
};

export const ResolutionForm: FC<TResolutionFormProps> = (props): ReactElement => {
	const first = A.head(props.exception.options)?.action ?? null;
	const [action, setAction] = useState<TResolutionAction | null>(first);
	const [note, setNote] = useState("");
	const resolve = useResolveException();
	const chosen = A.find(
		props.exception.options,
		(option: TResolutionOptionWire): boolean => option.action === action,
	);
	return (
		<div className="space-y-3">
			<fieldset className="space-y-2">
				<legend className="text-label font-semibold tracking-wide text-ink-muted uppercase">
					{EXCEPTIONS_MESSAGE.RESOLUTION}
				</legend>
				{A.map(
					props.exception.options,
					(option: TResolutionOptionWire): ReactElement => (
						<label
							key={option.action}
							className={cn(
								"flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2",
								option.action === action ? "border-ink bg-navy-soft" : "border-line hover:bg-paper",
							)}
						>
							<input
								type="radio"
								name={`resolution-${props.exception.id}`}
								className="mt-1 accent-ink"
								checked={option.action === action}
								onChange={(): void => setAction(option.action)}
							/>
							<span>
								<span className="block text-sm font-medium text-ink">{RESOLUTION_LABEL[option.action]}</span>
								<span className="block text-xs text-ink-muted">{RESOLUTION_HINT[option.action]}</span>
							</span>
						</label>
					),
				)}
			</fieldset>
			{chosen === undefined || chosen === null ? null : (
				<div>
					<p className="mb-1.5 text-label font-semibold tracking-wide text-ink-muted uppercase">
						{EXCEPTIONS_MESSAGE.PREVIEW}
					</p>
					<PostingsTable postings={chosen.postings} />
				</div>
			)}
			<FieldLabel text={EXCEPTIONS_MESSAGE.NOTE}>
				<TextArea
					value={note}
					placeholder={EXCEPTIONS_MESSAGE.NOTE_PLACEHOLDER}
					onChange={(event): void => setNote(event.target.value)}
				/>
			</FieldLabel>
			{resolve.error === null ? null : <InlineError error={resolve.error} />}
			<Button
				variant={BUTTON_VARIANT.PRIMARY}
				icon={<CheckCheck aria-hidden size={16} />}
				disabled={action === null || resolve.isPending}
				onClick={(): void => {
					if (action !== null) {
						resolve.mutate({
							id: props.exception.id,
							action,
							note: note.trim().length === 0 ? null : note.trim(),
						});
					}
				}}
			>
				{EXCEPTIONS_MESSAGE.RESOLVE}
			</Button>
		</div>
	);
};
