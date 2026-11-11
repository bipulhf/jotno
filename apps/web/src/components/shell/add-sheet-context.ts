import { createContext, useContext } from 'react'

export const AddSheetContext = createContext<{ open: (memberId?: string | null | unknown) => void }>({
  open: () => {},
})
export const useAddSheet = () => useContext(AddSheetContext)
