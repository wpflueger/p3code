import type { ProviderAuthMethod } from "@t3tools/contracts/providerSetup";

const CHATGPT_METHOD = "chatgpt";
const OTHER_CHATGPT_ACCOUNT_METHOD = "chatgpt-change-account";

/** The ChatGPT accounts an environment has signed in with before, the current one first. */
const savedChatGptAccounts = (
  methods: ReadonlyArray<ProviderAuthMethod> | undefined,
): ReadonlyArray<ProviderAuthMethod> =>
  (methods ?? []).filter(({ id }) => id.startsWith("chatgpt-profile:"));

const isChatGptMethod = ({ id }: Pick<ProviderAuthMethod, "id">): boolean =>
  id === CHATGPT_METHOD || id === OTHER_CHATGPT_ACCOUNT_METHOD || id.startsWith("chatgpt-profile:");

/**
 * The ways to sign in worth choosing between. With saved ChatGPT accounts that is one of them or a
 * different one; without, there is only ChatGPT.
 */
export function signInChoices(
  methods: ReadonlyArray<ProviderAuthMethod>,
): ReadonlyArray<ProviderAuthMethod> {
  if (!methods.some(({ id }) => id === CHATGPT_METHOD)) return methods;
  const saved = savedChatGptAccounts(methods);
  return methods.filter(
    ({ id }) =>
      !isChatGptMethod({ id }) ||
      (saved.length === 0
        ? id === CHATGPT_METHOD
        : id === OTHER_CHATGPT_ACCOUNT_METHOD || saved.some((account) => account.id === id)),
  );
}
