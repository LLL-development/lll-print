/** What a list says when it has nothing: one line of plain grey text. */
export function EmptyState({ children }: { children: string }) {
  return <p className="empty">{children}</p>
}
