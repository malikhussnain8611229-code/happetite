import { createContext, useContext } from 'react'
import { classic } from './appearance'

export const DesignContext = createContext(classic)
export const useStorefrontDesign = () => useContext(DesignContext)
