import type { TExceptionWire, TTeamMember } from "@lr/contracts";
import { A } from "@mobily/ts-belt";
import { UserRoundCheck } from "lucide-react";
import { type FC, type ReactElement, useState } from "react";
import { Button } from "../../components/ui/button";
import { Select } from "../../components/ui/fields";
import { InlineError } from "../../components/ui/states";
import { EXCEPTIONS_MESSAGE } from "../../messages/exceptions/message";
import { useAssignException } from "./use-exceptions";

export type TAssignFormProps = {
	readonly exception: TExceptionWire;
	readonly team: ReadonlyArray<TTeamMember>;
};

export const AssignForm: FC<TAssignFormProps> = (props): ReactElement => {
	const [assignee, setAssignee] = useState(props.exception.assignee ?? A.head(props.team)?.name ?? "");
	const assign = useAssignException();
	return (
		<div className="space-y-2">
			<div className="flex flex-wrap items-end gap-2">
				<label className="flex flex-col gap-1 text-label font-medium text-ink-muted">
					<span>{EXCEPTIONS_MESSAGE.ASSIGN_TO}</span>
					<Select
						value={assignee}
						onChange={(event): void => setAssignee(event.target.value)}
						className="min-w-48"
					>
						{A.map(
							props.team,
							(member: TTeamMember): ReactElement => (
								<option key={member.id} value={member.name}>
									{member.name}
								</option>
							),
						)}
					</Select>
				</label>
				<Button
					icon={<UserRoundCheck aria-hidden size={16} />}
					disabled={assign.isPending || assignee.length === 0 || assignee === props.exception.assignee}
					onClick={(): void => assign.mutate({ id: props.exception.id, assignee })}
				>
					{EXCEPTIONS_MESSAGE.ASSIGN}
				</Button>
			</div>
			{assign.error === null ? null : <InlineError error={assign.error} />}
		</div>
	);
};
