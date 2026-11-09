import { createContext, useContext } from 'react'

export const AddSheetContext = createContext<{ open: () => void }>({ open: () => {} })
export const useAddSheet = () => useContext(AddSheetContext)
