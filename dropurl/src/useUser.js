import { useContext } from 'react'
import { UserContext } from './userContextDef'

export function useUser() {
  return useContext(UserContext)
}
