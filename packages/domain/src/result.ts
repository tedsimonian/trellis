/**
 * The outcome of an operation whose failure is an expected business result
 * rather than an exception.
 *
 * The coding standards reserve `Result` for business logic and `try`/`catch`
 * for I/O. In this product almost every interesting failure is a business
 * result: a candidate the validator refused, a crop field the confidence gate
 * blocked, a model that could not meet its contract. None of those is
 * exceptional and all of them have to be reported to the user or the diary,
 * so none of them should be thrown.
 */
export type Result<TValue, TError> =
  { readonly ok: true; readonly value: TValue } | { readonly ok: false; readonly error: TError };

/**
 * Wraps a value as a successful result.
 *
 * @param value - The value the operation produced.
 * @returns A successful result carrying the value.
 */
export function ok<TValue>(value: TValue): Result<TValue, never> {
  return { ok: true, value };
}

/**
 * Wraps an error as a failed result.
 *
 * @param error - The reason the operation did not produce a value.
 * @returns A failed result carrying the error.
 */
export function err<TError>(error: TError): Result<never, TError> {
  return { ok: false, error };
}

/**
 * Asserts that a value is impossible, so an unhandled enumeration value becomes
 * a compile error rather than a runtime surprise.
 *
 * This is the mechanism that pays for the closed vocabularies: adding a value
 * to an enumeration breaks the build at every site that must handle it.
 *
 * @param value - The value the type system believes cannot occur.
 * @param context - What was being decided, for the runtime message.
 * @throws {Error} Always. Reaching this function at runtime means the compiler was lied to.
 */
export function assertNever(value: never, context: string): never {
  throw new Error(`${context}: unhandled value ${JSON.stringify(value)}`);
}
