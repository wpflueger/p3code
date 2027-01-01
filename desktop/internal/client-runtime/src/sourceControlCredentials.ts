import type { SecretReference } from "@p3tools/contracts/secretReference";
import type { ServerSettings, ServerSettingsPatch } from "@p3tools/contracts/settings";

type Settings = Pick<ServerSettings, "sourceControlHosts">;
type CredentialPatch = (latest: Settings) => ServerSettingsPatch;

/** One saved login detail of a forge, edited in its own form: a host's token, or a named field. */
export interface SourceControlCredential {
  readonly id: string;
  readonly label: string;
  readonly description: string | undefined;
  readonly placeholder: string | undefined;
  /** False for plain text, such as an account's email. */
  readonly secret: boolean;
  /** Only a reference or plain text; of a stored secret the client knows just that it is there. */
  readonly saved: string | SecretReference | undefined;
  readonly stored: boolean;
  /** An empty value clears it. Built from the settings as they are when it is sent. */
  readonly patch: (value: string | SecretReference) => CredentialPatch;
}
