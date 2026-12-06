import { useCallback, useSyncExternalStore } from "react";
import { useGenesis, useScreen, type PendingInput } from "@nirvanacp/sdk/react";

/** The args of a pending `invoke` of `command`, or undefined. */
export function invoked<A>(input: PendingInput, command: string): A | undefined {
  return input.op === "invoke" && input.args.command === command ? input.args.args as A : undefined;
}

/**
 * The args of the last pending `name` command for one target, such as a like of one post, in the
 * context of the screen the component is on. Only that target's own call changes the result, so a
 * call for another row draws nothing here.
 */
export function usePendingCall<A extends { id: string }>(name: string, id: string): A | undefined {
  const genesis = useGenesis();
  const context = useScreen()?.context;
  const handle = context === undefined ? null : genesis.context(context);
  const subscribe = useCallback((listener: () => void) => handle ? handle.subscribePending(listener) : () => {}, [handle]);
  return useSyncExternalStore(subscribe, () => {
    if (!handle) return undefined;
    const pending = handle.pending();
    for (let index = pending.length - 1; index >= 0; index--) {
      const args = invoked<A>(pending[index]!, name);
      if (args?.id === id) return args;
    }
    return undefined;
  });
}
