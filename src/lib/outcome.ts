/** What a server action hands back: either a value, or a sentence a person can act on. Never an exception. */
export type Outcome<T> = { ok: true; value: T } | { ok: false; message: string };

export const done = <T,>(value: T): Outcome<T> => ({ ok: true, value });
export const fail = (message: string): { ok: false; message: string } => ({ ok: false, message });

/** Turn a database error into words a reader can use. Unknown errors never leak internals. */
export function refuse(error: { code?: string }): { ok: false; message: string } {
  switch (error.code) {
    case "42501":
      return fail("You do not have permission to do that.");
    case "23505":
      return fail("That already exists.");
    case "23514":
      return fail("One of the values was not accepted.");
    case "23503":
      return fail("That refers to something that no longer exists.");
    default:
      return fail("Something went wrong on our side. Please try again.");
  }
}

/** For the browser side: lets TanStack Query treat a refusal as a failed mutation. */
export function valueOrThrow<T>(o: Outcome<T>): T {
  if (!o.ok) throw new Error(o.message);
  return o.value;
}
