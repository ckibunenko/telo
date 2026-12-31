import type { Izvedba } from './gradja'
import { IZVEDBE } from './izvedbe'
import { OPISI } from './opisi'

export type { Izvedba }
/** vežbe koje model ume da izvede */
export const IZVODIVE = Object.keys(IZVEDBE)
export const imaPokret = (naziv: string) => naziv in IZVEDBE
export const izvedba = (naziv: string): Izvedba | null => IZVEDBE[naziv]?.() ?? null
export const opis = (naziv: string) => OPISI[naziv]
