import { FileUp, Upload } from "lucide-react";
import type { FC, ReactElement, ReactNode } from "react";
import { BUTTON_VARIANT, Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { InlineError } from "../../components/ui/states";
import { IMPORTS_MESSAGE } from "../../messages/imports/message";

export type TUploadCardProps = {
	readonly title: string;
	readonly hint: string;
	readonly accept: string;
	readonly fileName: string | null;
	readonly onFile: (file: File | null) => void;
	readonly onSubmit: () => void;
	readonly pending: boolean;
	readonly result: string | null;
	readonly error: unknown;
	readonly extra?: ReactNode;
};

export const UploadCard: FC<TUploadCardProps> = (props): ReactElement => (
	<Card title={props.title} subtitle={props.hint}>
		<div className="space-y-3">
			{props.extra}
			<label className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-line-strong bg-paper px-4 py-6 text-center hover:bg-sunken">
				<FileUp aria-hidden size={22} className="text-ink-subtle" />
				<span className="text-sm font-medium text-ink">{props.fileName ?? IMPORTS_MESSAGE.CHOOSE}</span>
				<input
					type="file"
					accept={props.accept}
					className="sr-only"
					onChange={(event): void => props.onFile(event.target.files?.item(0) ?? null)}
				/>
			</label>
			<Button
				variant={BUTTON_VARIANT.PRIMARY}
				icon={<Upload aria-hidden size={16} />}
				disabled={props.fileName === null || props.pending}
				onClick={props.onSubmit}
			>
				{props.pending ? IMPORTS_MESSAGE.IMPORTING : IMPORTS_MESSAGE.IMPORT}
			</Button>
			{props.result === null ? null : (
				<p role="status" className="rounded-md bg-mint-soft px-3 py-2 text-sm text-ink">
					{props.result}
				</p>
			)}
			{props.error === null ? null : <InlineError error={props.error} />}
		</div>
	</Card>
);
