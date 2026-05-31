/**
 * Tiny classname joiner. Avoids a dependency on clsx/classnames.
 */
export function cn(
  ...inputs: Array<string | false | null | undefined>
): string {
  return inputs.filter(Boolean).join(" ");
}
