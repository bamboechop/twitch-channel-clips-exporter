// Native modal dialogs make the background inert, but Tab can still leave for browser chrome.
export function cycleFocus(event: KeyboardEvent) {
  const dialog = event.currentTarget as HTMLDialogElement
  const items = Array.from(
    dialog.querySelectorAll<HTMLElement>(
      'button, a[href], input, select, summary, iframe, [tabindex]',
    ),
  ).filter((el) => el.tabIndex >= 0 && !el.matches(':disabled') && el.getClientRects().length)
  const first = items[0],
    last = items.at(-1)
  if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
    event.preventDefault()
    const target = event.shiftKey ? last : first
    target?.focus()
  }
}
