import { useCallback, useRef } from 'react'
import { useMutation, type UseMutationOptions } from '@tanstack/react-query'

/**
 * useMutation for a Save or Submit button, sent once however fast it is
 * clicked.
 *
 * <p>React Query only flips isPending on a later tick, so two quick clicks
 * could both get through before the button turned disabled, and a payment or
 * a customer was saved twice. This holds a flag that is set on the click
 * itself and cleared once the answer, and its onSuccess or onError, is done.
 * A click while it is set does nothing; isPending then disables the button.
 */
export function useSubmit<TData = unknown, TVariables = void>(
  options: UseMutationOptions<TData, Error, TVariables>,
) {
  const inFlight = useRef(false)
  const mutation = useMutation<TData, Error, TVariables>({
    ...options,
    onSettled: (...settled) => {
      inFlight.current = false
      return options.onSettled?.(...settled)
    },
  })
  const { mutate: send } = mutation
  const mutate = useCallback((variables: TVariables) => {
    if (inFlight.current) {
      return
    }
    inFlight.current = true
    send(variables)
  }, [send])
  return { ...mutation, mutate }
}
